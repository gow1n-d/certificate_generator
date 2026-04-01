import requests

url_base = 'http://localhost:5000/api'

excel_path = 'uploads/excel/1774574453_TESTNEW.xlsx'
template_path = 'uploads/templates/1774574520_Gold Modern Appreciation Certificate  (1).pdf'

print("Uploading Excel...")
with open(excel_path, 'rb') as f:
    res = requests.post(f"{url_base}/upload/excel", files={"file": f})
print(res.status_code, res.json())

print("Uploading Template...")
with open(template_path, 'rb') as f:
    res = requests.post(f"{url_base}/upload/template", files={"file": f})
print(res.status_code, res.json())

print("Setting Mapping...")
req = {
    "mapping": {'name': 'Author', 'email': 'Email id', 'college': 'college', 'year': ''},
    "positions": {},
    "fontSizes": {},
    "fontColors": {}
}
res = requests.post(f"{url_base}/mapping", json=req)
print(res.status_code, res.json())

print("Requesting Preview...")
res = requests.post(f"{url_base}/preview")
print(res.status_code)
try:
    print(res.json())
except Exception as e:
    print(res.text)

