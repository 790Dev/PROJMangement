import Mailgen from "mailgen";
import nodemailer from 'nodemailer'


const sendEmail = async(options) => {

    const mailGenrator = new Mailgen({
        theme : "default",
        product: {
            name: "Task Manager",
            link: "https://taskmangerlink.com"
        }
    })

    const emailTextual = mailGenrator.generatePlaintext(options.mailgenContent)
    const emailHtml = mailGenrator.generate(options.mailgenContent)

    const transporter = nodemailer.createTransport({
        host: process.env.MAILTRAP_SMTP_HOST,
        port: process.env.MAILTRAP_SMTP_PORT,
        auth:{

            user: process.env.MAILTRAP_SMTP_USER,
            pass: process.env.MAILTRAP_SMTP_PASS
        } 
        
    })

    const mail = {

        from: "mail.taskmanger@example.com",
        to: options.email,
        subject: options.subject,
        text: emailTextual,
        html: emailHtml

    }

    try{

        await transporter.sendMail(mail)

    } catch(error){
        console.error("email service failed")
    }

}


const emailVerificationMailgenContent = (username,verificationUrl)=>{

    return {

        body: {
            name : username,
            intro: "Welcome to our App",
            action:{
                intructions: "To verify click the button",
                button: {
                    color : "#22BC66",
                    text: "Verify your Email",
                    link: verificationUrl
                }
            },
            outro : "Need help , reply to the email"
        }

    }

}
const forgotPasswordMailgenContent = (username,passwordResetURL)=>{

    return {

        body: {
            name : username,
            intro: "Reset your password",
            action:{
                intructions: "To verify click the button",
                button: {
                    color : "#22BC66",
                    text: "Click to reset your password ",
                    link: passwordResetURL
                }
            },
            outro : "Need help , reply to the email"
        }

    }

}


export {
  forgotPasswordMailgenContent,
  emailVerificationMailgenContent,
  sendEmail,
};