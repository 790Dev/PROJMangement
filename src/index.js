import dotenv from 'dotenv'
import express from 'express'
import cors from 'cors'
import connectDB from './db/index.js'
import cookieParser from 'cookie-parser'


const app = express()

dotenv.config();
const PORT = process.env.PORT || 3000

app.use(express.json({limit:"16kb"}))
app.use(express.urlencoded({extended:true, limit: "16kb" }))
app.use(express.static("public"))

//cors configrations
app.use(cors({
    origin: process.env.CORS_ORIGIN?.split(",") || "http://localhost:5173",
    credentials: true,
    methods: ["GET","POST","PUT","PATCH","DELETE","OPTIONS"],
    allowedHeaders: ['Authorization','Content-Type'],
}))

app.use(cookieParser());


//import All the Routes
import healthCheckRouter from "./routes/healthCheck.routes.js"
import authRouter from "./routes/auth.routes.js"


app.use("/api/v1/healthCheck", healthCheckRouter)
app.use("/api/v1/auth", authRouter)

connectDB().then(()=>{

    app.listen(PORT,()=>{
        console.log(`App is running on ${PORT} `);
        
    })

})
.catch((err)=>{
    console.log("MongoDB connection failed",err);
    process.exit(1);
    
})