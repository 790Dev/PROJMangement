import {User} from "../models/user.models.js"
import {ApiResponse} from "../utils/api-response.js"
import {asyncHandler} from "../utils/async-handler.js"
import {ApiError} from "../utils/api-error.js"
import jwt from 'jsonwebtoken'


import { emailVerificationMailgenContent, sendEmail } from "../utils/mail.js"
import { hash } from "bcrypt"


const generateAccessandRefreshToken = async (userId) => {
    try{
        const user = await User.findById(userId)
        const accessToken = user.generateAccessToken()
        const refreshToken = user.generateRefreshToken()

        user.refreshToken = refreshToken
        await user.save({
            validateBeforeSave: false
        })

        return {accessToken,refreshToken}
    }
    catch(error){
        throw new ApiError(500, "something wrong in generating token")
    }
}

const registerUser = asyncHandler(async(req,res)=>{

    const {email,username,password, role} = req.body

    const existedUser = await User.findOne({
        $or:[{username},{email}]
    })

    if(existedUser){
        throw new ApiError(409,"User with email or username already exists")
    }

    const user = await   User.create({
        email,
        password,
        username,
        isEmailVerified: false

    })

    const {unhashedToken,hashedToken,tokenExpiry} = user.generateTemporaryToken()

    user.emailVerificationToken = hashedToken
    user.emailVerificationExpiry = tokenExpiry

    await user.save({validateBeforeSave:false})

    await sendEmail({

        email: user.email,
        subject: "Please verify your email",
        mailgenContent: emailVerificationMailgenContent(
            user.username,
            `${req.protocol}://${req.get("host")}/api/vi/users/verify-email/${unhashedToken}`
        ),

        

    })

    const createdUser = await User.findById(user._id).select(
        "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
    );

    if(!createdUser){
        throw new ApiError(500,"Something went wrong while creating the user")
    }

    return res.status(201).json(
        new ApiResponse(200,
            {user:createdUser},
            "User registered successfully and verification email has been sent on your email")
    )

})


const login = asyncHandler(async(req,res)=>{

    const {email,password} = req.body

    if(!email){
        throw new ApiError(400, "Username or email is required")
    }

    const user = await User.findOne({email})

    if(!user){
        throw new ApiError(400,"User doesnot exist")
    }

    const isPasswordValid = await user.isPasswordCorrect(password);

    if (!isPasswordValid) {
      throw new ApiError(401, "Invalid Credentials");
    }


    const {accessToken,refreshToken} = await generateAccessandRefreshToken(user._id);

    const loggedInUser = await User.findById(user._id).select(
      "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
    );

    const options = {
        httpOnly : true,
        secure: false,    
    }

    return res
    .status(200)
    .cookie("accessToken" , accessToken,options)
    .cookie("refreshToken" , refreshToken, options)  
    .json(
        new ApiResponse(
            200,
            {
                user: loggedInUser,
                accessToken,
                refreshToken,
            },
            "User logged in Successfully"
        )
    )



})

const logoutUser = asyncHandler(async(req,res)=>{

    await User.findByIdAndUpdate(
        req.user._id,
        {
            $set:{
                refreshToken: ""
            },        
        },{
            new: true
        }
    )

    const options = {
        httpOnly: true,
        secure: false,
    }
    return res.status(200) 
    .clearCookie("accessToken",options)  
    .clearCookie("refreshToken",options)  
    .json(new ApiResponse(200,{},"User Logged Out"))  

})

const getCurrentUser = asyncHandler(async(req,res)=>{

    return res.status(200).json(new ApiResponse(
        200,
        req.user,
        "Current user fetched successfully"
    ))

})

const verifyEmail = asyncHandler(async(req,res)=>{

    const {verificationToken} = req.params

    if(!verificationToken){
        throw new ApiError(400,"Email verification token is missing")
    }

    let hashedToken = crypto
        .createHash("sha256")
        .update(verificationToken)
        .digest("hex")
    
    const user = await User.findOne({
        emailVerificationToken : hashedToken,
        emailVerificationExpiry: {gt:Date.now()}
    })

    if(!user){
        throw new ApiError(400,"Token is invalid or expired")
    }

    user.emailVerificationToken = undefined
    user.emailVerificationExpiry = undefined

    user.isEmailVerified = true
    await user.save({validateBeforeSave:false})

    return res.status(200).json(
        new ApiResponse(200,
            {
                isEmailVerified: true
            },
            "Email is Verified"
        )
    )

})

const resendEmailVerification = asyncHandler(async(req,res)=>{

    const user = await User.findById(req.user?._id);

    if(!user){
        throw new ApiError(404, "User doesnot exist")
    }
    
    if(user.isEmailVerified){
        throw new ApiError(409, "User has verified its email")
        
    }

    const { unhashedToken, hashedToken, tokenExpiry } =
      user.generateTemporaryToken();

    user.emailVerificationToken = hashedToken;
    user.emailVerificationExpiry = tokenExpiry;

    await user.save({ validateBeforeSave: false });

    await sendEmail({
      email: user.email,
      subject: "Please verify your email",
      mailgenContent: emailVerificationMailgenContent(
        user.username,
        `${req.protocol}://${req.get("host")}/api/vi/users/verify-email/${unhashedToken}`,
      ),
    });

    return res.status(200).json(
        new ApiResponse(200,{},"Mail has been sent ")
    )


})

const refreshAccessToken = asyncHandler(async(req,res)=>{

    const incomingRefreshToken = req.cookies.refreshToken ||    req.body.refreshToken

    if(!incomingRefreshToken){
        throw new ApiError(401,"unauthorized action")
    }

    try{

        const decodedToken = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET);

        const user = await User.findById(decodeToken?._id)

        if(!user){
            throw new APiError(401,"Invalid refresh Token")
        }
        
        if(incomingRefreshToken !== user?.refreshToken){
            throw new APiError(401,"Refresh Token is expired")
        }

        const options = {
            httpOnly : true,
            secure : false
        }

        const {accessToken,refreshToken: newRefreshToken } = await generateAccessandRefreshToken(user._id)

        user.refreshToken = newRefreshToken
        await user.save()

        return res.status(200)
            .cookie("accessToken",accessToken,options)
            .cookie("refreshToken",newRefreshToken,options)
            .json(
                new ApiResponse(
                    200,
                    {accessToken,refreshToken:newRefreshToken},
                    "Access token refreshed"
                )
            )

    } catch(error){

        throw new APiError(401, "Refresh Token is invalid");


    }


})

const forgotPasswordRequest = asyncHandler( async(req,res)=>{

    const {email} = req.body;

    const user = await User.findOne(email);

    if(!user){
        throw new ApiError(404,"User doenot exist")
    }

    const {unhashedToken, hashedToken , tokenExpiry} = user.generateTemporaryToken();

    const forgotPasswordToken = hashedToken
    const forgotPasswordExpiry = tokenExpiry
    
    await user.save({validateBeforeSave : false})

    await sendEmail({
      email: user.email,
      subject: "Password reset email",
      mailgenContent: forgotPasswordMailgenContent(
        user.username,
        `${process.env.FORGOT_PASSWORD_REDIRECT_URL}/${unhashedToken}`,
      ),
    });

    return res.status(200).json(
        new ApiResponse(200,{},"password reset is sent")
    )

} )


const resetForgotPassword = asyncHandler( async(req,res)=> {

    const {resetToken}  = req.params
    const {newPassword} = req.body

    let hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex")

    const user = await User.findOne({
        forgotPasswordToken: hashedToken,
        forgotPasswordExpiry: {$gt: Date.now()}
    })

    if(!user){
        throw new ApiError(404,"User doenot exist")
    }

    user.forgotPasswordExpiry = undefined
    user.forgotPasswordToken = undefined

    user.password = newPassword
    await user.save({validateBeforeSave: false})

    return res
      .status(200)
      .json(new ApiResponse(200, {}, "Password reset successful"));


})

const changeCurrentPassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  const user = await User.findById(req.user?._id);

  const isPasswordValid = await user.isPasswordCorrect(oldPassword);

  if (!isPasswordValid) {
    throw new ApiError(400, "Invalid old Password");
  }

  user.password = newPassword;
  await user.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password changed successfully"));
});





export {registerUser, login,logoutUser , getCurrentUser , verifyEmail ,refreshAccessToken, forgotPasswordRequest,changeCurrentPassword,resetForgotPassword};