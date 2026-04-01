import os
from dotenv import load_dotenv

load_dotenv()
print("USER:", os.getenv("SMTP_USER"))
print("PASS:", os.getenv("SMTP_PASS"))
