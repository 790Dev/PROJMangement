import {User} from "../models/user.models.js"
import {ApiResponse} from "../utils/api-response.js"
import {asyncHandler} from "../utils/async-handler.js"
import {ApiError} from "../utils/api-error.js"


import { emailVerificationMailgenContent, sendEmail } from "../utils/mail.js"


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


export {registerUser, login,logoutUser};