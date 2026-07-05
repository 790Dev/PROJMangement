import Mailgen from "mailgen";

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


export {forgotPasswordMailgenContent,emailVerificationMailgenContent};