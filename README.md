# Cloudflare Zero Trust Access Policy IP Updater

This script dynamically updates a Cloudflare Zero Trust Access Policy's IP address by resolving a dynamic DNS hostname to its current IP address, then updating the policy accordingly using Cloudflare's API.

## Prerequisites

- Node.js (version 18 or higher recommended)
- Cloudflare account with Zero Trust enabled
- Cloudflare API token with `Access:Edit` permissions
- A dynamic DNS hostname that resolves to your current public IP

## Setup

1. **Get your Cloudflare Account ID:**
   - Log into your Cloudflare dashboard
   - Go to the right sidebar and copy your Account ID

2. **Create a Cloudflare API Token:**
   - Go to [Cloudflare API Tokens](https://dash.cloudflare.com/profile/api-tokens)
   - Click "Create Token"
   - Use "Custom token" template
   - Set permissions:
     - Zone:Zone:Read (if needed for your setup)
     - Account:Access:Edit
   - Set Account Resources to "Include - All accounts" or your specific account
   - Copy the generated token

3. **Set Environment Variables:**
   ```bash
   export CLOUDFLARE_API_TOKEN="your_api_token_here"
   export CLOUDFLARE_ACCOUNT_ID="your_account_id_here"
   ```

   Or create a `.env` file (not recommended for production):
   ```bash
   CLOUDFLARE_API_TOKEN=your_api_token_here
   CLOUDFLARE_ACCOUNT_ID=your_account_id_here
   ```

## Usage

```bash
node updatePolicy.js <policy_id> <domain>
```

### Parameters:
- `policy_id`: The ID of the Cloudflare access policy to update
- `domain`: The dynamic DNS hostname to resolve for the current IP

### Example:
```bash
node updatePolicy.js 1234567890abcdef myhome.ddns.net
```

## Example Output

### Success:
```
$ node updatePolicy.js 1234567890abcdef myhome.ddns.net
Resolving IP for myhome.ddns.net...
Resolved IP for myhome.ddns.net: 198.51.100.77
Fetching policy 1234567890abcdef...
Fetched policy 1234567890abcdef successfully.
Updating IP in policy...
Policy updated successfully.
```

### Error:
```
$ node updatePolicy.js 1234567890abcdef badhost.example
Error: Failed to resolve domain badhost.example (ENOTFOUND)
```

## Finding Your Policy ID

1. Go to your Cloudflare Zero Trust dashboard
2. Navigate to Access > Policies
3. Find your policy and click on it
4. The policy ID will be in the URL: `https://dash.cloudflare.com/.../access/policies/{policy_id}`

## Automation

To run this script automatically when your IP changes, you can:

1. **Set up a cron job** (Linux/macOS):
   ```bash
   # Run every 5 minutes
   */5 * * * * /usr/bin/node /path/to/updatePolicy.js <policy_id> <domain>
   ```

2. **Use a systemd timer** (Linux):
   Create a service file and timer for more robust scheduling

3. **Use a task scheduler** (Windows):
   Set up a scheduled task to run the script periodically

## Troubleshooting

### Common Issues:

1. **"CLOUDFLARE_API_TOKEN environment variable is required"**
   - Make sure you've set the environment variable correctly
   - Check that the token has the required permissions

2. **"Failed to resolve domain"**
   - Verify your dynamic DNS hostname is correct
   - Check that the hostname resolves to an IPv4 address

3. **"No IP condition found in policy"**
   - Ensure your policy has IP-based conditions in the include or exclude arrays
   - The script looks for conditions with the structure: `{ "ip": { "ip": ["IP/32"] } }`

4. **"API request failed: 403"**
   - Check your API token permissions
   - Verify your account ID is correct

## Security Notes

- Never commit your API token to version control
- Use environment variables or secure secret management
- Consider using a dedicated API token with minimal required permissions
- The script only uses core Node.js modules - no external dependencies

## License

This script is provided as-is for educational and operational purposes. 