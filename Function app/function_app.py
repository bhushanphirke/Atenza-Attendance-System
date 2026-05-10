import azure.functions as func
import smtplib
import json
from dotenv import load_dotenv
import os

load_dotenv()

app = func.FunctionApp()

@app.route(route="sendMail", methods=["POST"], auth_level=func.AuthLevel.ANONYMOUS)
def send_mail(req: func.HttpRequest) -> func.HttpResponse:
    try:
        data = req.get_json()

        sender = os.getenv("EMAIL_USER")
        password = os.getenv("EMAIL_PASS")

        receiver = data.get("email")
        name = data.get("name")
        messageText = data.get("message")

        if not receiver:
            return func.HttpResponse("Email missing", status_code=400)

        subject = "Attendance Alert"
        body = f"Hello {name},\n\n{messageText}"

        message = f"Subject: {subject}\n\n{body}"

        server = smtplib.SMTP("smtp.gmail.com", 587)
        server.starttls()
        server.login(sender, password)
        server.sendmail(sender, receiver, message)
        server.quit()

        return func.HttpResponse(
            json.dumps({"message": "Mail sent"}),
            mimetype="application/json"
        )

    except Exception as e:
        return func.HttpResponse(str(e), status_code=500)