Here’s a **Product Requirements Document (PRD)** for the script you described, tailored for a junior developer and covering all necessary details.

---

# **PRD – Cloudflare Zero Trust Access Policy IP Updater Script**

## **Purpose**

This script updates a Cloudflare Zero Trust Access Policy’s IP address dynamically by resolving a dynamic DNS hostname to its current IP address, then updating the policy accordingly using Cloudflare’s API.

The script ensures that the IP-based access restriction stays up to date when the user’s public IP address changes.

---

## **Scope**

* **In Scope:**

  * Resolving the current IP address of a given hostname (dynamic DNS domain).
  * Fetching the specified Cloudflare Zero Trust Access Policy.
  * Updating the policy to use the resolved IP address.
  * Command-line execution with policy ID and domain passed as parameters.

* **Out of Scope:**

  * Creating or deleting policies.
  * Any scheduling (cron or similar).
  * Input validation beyond basic parameter checks.
  * Error reporting beyond console logging.

---

## **Assumptions & Dependencies**

* Node.js runtime is available (version ≥ 18 recommended).
* No external Node.js packages will be used — only core modules (`https`, `dns`, `process`).
* Cloudflare API token is available as an environment variable (`CLOUDFLARE_API_TOKEN`).
* The Cloudflare account ID is known and hardcoded or stored as an environment variable (`CLOUDFLARE_ACCOUNT_ID`).
* The target Cloudflare policy already exists and uses IP-based conditions.
* IPv4 is assumed (no IPv6 handling unless specifically requested).

---

## **Inputs**

| Input                                | Description                                             | Required | Example              |
| ------------------------------------ | ------------------------------------------------------- | -------- | -------------------- |
| `policy_id`                          | The ID of the Cloudflare access policy to update.       | Yes      | `1234567890abcdef`   |
| `domain`                             | The dynamic DNS hostname to resolve for the current IP. | Yes      | `myhome.ddns.net`    |
| Environment: `CLOUDFLARE_API_TOKEN`  | Cloudflare API token with `Access:Edit` permissions.    | Yes      | `cf_api_token_value` |
| Environment: `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID.                                  | Yes      | `0987654321abcdef`   |

---

## **Outputs**

* Console logs indicating:

  * Resolved IP address.
  * Policy fetched successfully.
  * Policy updated successfully.
* Errors logged with helpful messages if something fails.

---

## **High-Level Flow**

1. **Validate Inputs:** Check that `policy_id` and `domain` are provided.
2. **Resolve IP Address:** Use DNS lookup to get the current IPv4 address of the domain.
3. **Fetch Current Policy:** Call Cloudflare API `GET /accounts/{account_id}/access/policies/{policy_id}` to get current policy JSON.
4. **Modify Policy JSON:** Replace the IP condition(s) in the policy with the resolved IP address (in CIDR `/32`).
5. **Update Policy:** Call Cloudflare API `PUT /accounts/{account_id}/access/policies/{policy_id}` with modified JSON.
6. **Report Success/Failure:** Log status to console.

---

## **Detailed Requirements**

### **1. CLI Execution**

* Script should be run as:

  ```bash
  node updatePolicy.js <policy_id> <domain>
  ```
* Validate that both parameters are present; if not, show usage help and exit with code `1`.

### **2. DNS Resolution**

* Use Node.js `dns.promises.lookup(domain)` to get the IP address.
* Support only IPv4 (`family: 4`).
* If resolution fails, exit with error message.

### **3. Fetch Current Policy**

* Use Node.js `https` module.
* Send GET request to:

  ```
  https://api.cloudflare.com/client/v4/accounts/${account_id}/access/policies/${policy_id}
  ```
* Include header:

  ```
  Authorization: Bearer ${CLOUDFLARE_API_TOKEN}
  Content-Type: application/json
  ```
* Parse JSON response.
* Validate `success` is `true`.
* Extract policy data (`result`).

### **4. Modify Policy**

* Find any IP-based condition in `policy.include` or `policy.exclude` (depending on your use case).
* Replace its value with `[resolved_ip + "/32"]`.
* Example:
  Before:

  ```json
  { "ip": { "ip": ["203.0.113.5/32"] } }
  ```

  After:

  ```json
  { "ip": { "ip": ["198.51.100.77/32"] } }
  ```

> **Important:** For a junior developer — if unsure which part to replace, assume the first `"ip"` entry in `"include"`.

### **5. Update Policy**

* PUT request to the same endpoint, with updated JSON body.
* Check response `success` field.
* Log `"Policy updated successfully"` if OK.

### **6. Error Handling**

* Network/DNS/API errors should log meaningful messages.
* Non-200 HTTP responses should log status code and response body.
* Script should exit with code `1` on error.

---

## **Non-Functional Requirements**

* Must not use any external dependencies.
* Must run quickly (< 2 seconds typical).
* Must avoid hardcoding sensitive values.
* Must be idempotent (safe to re-run; updates same policy).

---

## **Example Output (Success)**

```
$ node updatePolicy.js 1234567890abcdef myhome.ddns.net
Resolved IP for myhome.ddns.net: 198.51.100.77
Fetched policy 1234567890abcdef successfully.
Updated IP in policy.
Policy updated successfully.
```

## **Example Output (Failure)**

```
$ node updatePolicy.js 1234567890abcdef badhost.example
Error: Failed to resolve domain badhost.example (ENOTFOUND)
```

---

Would you like me to also draft the **Node.js code skeleton** that follows this PRD (with comments for the junior developer)?
