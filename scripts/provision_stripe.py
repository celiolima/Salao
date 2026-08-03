import os, json, urllib.request

base = os.environ["INTEGRATION_PROXY_URL"]
job_id = "13f8e500-9037-4708-85a0-d414cf8434f1"
key = "sk-emergent-2AdA2C820Fe2eFfCd1"
req = urllib.request.Request(
    base + "/stripe/sandboxes",
    data=json.dumps({"job_id": job_id}).encode(),
    headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"},
    method="POST",
)
with urllib.request.urlopen(req) as r:
    sandbox = json.load(r)
print(json.dumps(sandbox, indent=2))
