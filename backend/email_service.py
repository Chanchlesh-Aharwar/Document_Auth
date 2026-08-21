import os, json, urllib.request, smtplib, logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

logger = logging.getLogger("email_service")

def get_setting(*names, default=""):
    for name in names:
        val = os.getenv(name)
        if val:
            return val
    return default

def send_email(to_email, subject, body, html=None):
    if not to_email:
        logger.warning("No recipient email provided")
        return False

    smtp_host = get_setting("SMTP_HOST")
    smtp_port = get_setting("SMTP_PORT")
    smtp_user = get_setting("SMTP_USER", "SMTP_USERNAME")
    smtp_pass = get_setting("SMTP_PASS", "SMTP_PASSWORD")
    smtp_from = get_setting("SMTP_FROM", "SMTP_FROM_EMAIL", "SMTP_USERNAME")
    smtp_from_name = os.getenv("SMTP_FROM_NAME", "")

    # Try SMTP first if configured
    if smtp_host and smtp_port and smtp_user and smtp_pass:
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = f"{smtp_from_name} <{smtp_from or smtp_user}>" if smtp_from_name else (smtp_from or smtp_user)
            msg["To"] = to_email
            msg.attach(MIMEText(body, "plain", "utf-8"))
            msg.attach(MIMEText(html or f"{body}\n", "html", "utf-8"))

            port = int(smtp_port)
            if port == 465:
                with smtplib.SMTP_SSL(smtp_host, port, timeout=15) as server:
                    server.login(smtp_user, smtp_pass)
                    server.sendmail(smtp_from or smtp_user, [to_email], msg.as_string())
            else:
                with smtplib.SMTP(smtp_host, port, timeout=15) as server:
                    server.starttls()
                    if smtp_user and smtp_pass:
                        server.login(smtp_user, smtp_pass)
                    server.sendmail(smtp_from or smtp_user, [to_email], msg.as_string())
            logger.info(f"Email sent via SMTP to {to_email}: {subject}")
            return True
        except Exception as e:
            logger.warning(f"SMTP failed for {to_email}: {e}")

    # Fallback to SendGrid
    sendgrid_key = os.getenv("SENDGRID_API_KEY", "")
    sendgrid_from = os.getenv("SENDGRID_FROM", "")
    if sendgrid_key and sendgrid_from:
        try:
            data = {
                "personalizations": [{"to": [{"email": to_email}]}],
                "from": {"email": sendgrid_from},
                "subject": subject,
                "content": [{"type": "text/plain", "value": body}],
            }
            req = urllib.request.Request(
                "https://api.sendgrid.com/v3/mail/send",
                data=json.dumps(data).encode(),
                headers={
                    "Authorization": f"Bearer {sendgrid_key}",
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                if resp.status == 202:
                    logger.info(f"Email sent via SendGrid to {to_email}: {subject}")
                    return True
        except Exception as e:
            logger.warning(f"SendGrid failed for {to_email}: {e}")

    logger.warning(f"No email sent to {to_email} (no SMTP/SendGrid configured)")
    return False
