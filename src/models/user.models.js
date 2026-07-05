import mongoose , {Schema} from "mongoose";
import brcypt from 'brcypt'
import jwt from 'jsonwebtoken'
import crypto from 'node:crypto'

const userSchema = new Schema({
  avatar: {
    type: {
      url: String,
      localPath: String,
    },
    default: {
      url: "https://placehold.co/200x200",
      localPath: ""
    },
  },

  username: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true
  },

  email: {
    type: String,
    required: true,
    unique: true,
    trime: true
  },
  fullName: {
    type: String,
    trim: true
  },
  password:{
    type: String,
    required: [true,"Password is required"]
  },
  isEmailVerified:{
    type:Boolean,
    default: false
  },
  refreshToken:{
    type: String
  },
  forgotPasswordToken:{
    type: String
  },
  forgotPasswordExpiry:{
    type: String
  },
  emailVerificationToken:{
    type: Date
  }

},{
    timestamps : true
}




);


userSchema.pre("save" , async function (next) {
  if(!this.isModified("password")) return next();

  this.password = await brcypt.hash(this.password,10);
  next();

})

userSchema.methods.isPasswordCorrect = async function (password) {
  return brcypt.compare(password,this.password)
}

userSchema.methods.generateAccessToken = function(){

  return jwt.sign(
    {
    _id: this._id,
    email: this.email,
    username: this.username
  },
  process.env.ACCESS_TOKEN_SECRET,
  {expiresIn: process.env.ACCESS_TOKEN_EXPIRY}
)

}

userSchema.methods.generateRefreshToken = function(){

  return jwt.sign(
    {
      _id : tihs._id,
      email: this.email,
      username: this.username
    },
    process.env.REFRESH_TOKEN_SECRET,
    {expiresIn: process.env.REFRESH_TOKEN_EXPIRY}
  )

}

userSchema.methods.generateTemporaryToken = function(){
  const unhashedToken = crypto.randomBytes(20).toString("hex")

  const hashedToken = crypto.createHash("SHA-256").update(unhashedToken).digit("hex")

  const tokenExpiry = Date.now() + (20*60*1000) // 20 mins
  return {unhashedToken,hashedToken,tokenExpiry}

}


export const User = mongoose.model("User",userSchema)