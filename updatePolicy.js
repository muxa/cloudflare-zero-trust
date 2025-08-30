#!/usr/bin/env node

const https = require('https');
const dns = require('dns').promises;
const { promisify } = require('util');

// Configuration
const CLOUDFLARE_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CLOUDFLARE_API_BASE = 'https://api.cloudflare.com/client/v4';

/**
 * Make HTTPS request to Cloudflare API
 * @param {string} method - HTTP method (GET, PUT, etc.)
 * @param {string} path - API path
 * @param {Object} data - Request body data (for PUT requests)
 * @returns {Promise<Object>} - Parsed JSON response
 */
function makeApiRequest(method, path, data = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'api.cloudflare.com',
            port: 443,
            path: `/client/v4${path}`,
            method: method,
            headers: {
                'Authorization': `Bearer ${CLOUDFLARE_API_TOKEN}`,
                'Content-Type': 'application/json'
            }
        };

        const req = https.request(options, (res) => {
            let responseData = '';
            
            res.on('data', (chunk) => {
                responseData += chunk;
            });
            
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(responseData);
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        resolve(parsed);
                    } else {
                        reject(new Error(`API request failed: ${res.statusCode} - ${parsed.errors?.[0]?.message || responseData}`));
                    }
                } catch (error) {
                    reject(new Error(`Failed to parse API response: ${error.message}`));
                }
            });
        });

        req.on('error', (error) => {
            reject(new Error(`Network error: ${error.message}`));
        });

        if (data) {
            req.write(JSON.stringify(data));
        }
        
        req.end();
    });
}

/**
 * Resolve domain to IPv4 address
 * @param {string} domain - Domain to resolve
 * @returns {Promise<string>} - Resolved IP address
 */
async function resolveDomain(domain) {
    try {
        const result = await dns.lookup(domain, { family: 4 });
        return result.address;
    } catch (error) {
        throw new Error(`Failed to resolve domain ${domain} (${error.code})`);
    }
}

/**
 * Fetch current policy from Cloudflare
 * @param {string} policyId - Policy ID to fetch
 * @returns {Promise<Object>} - Policy data
 */
async function fetchPolicy(policyId) {
    const path = `/accounts/${CLOUDFLARE_ACCOUNT_ID}/access/policies/${policyId}`;
    const response = await makeApiRequest('GET', path);
    
    if (!response.success) {
        throw new Error(`Failed to fetch policy: ${response.errors?.[0]?.message || 'Unknown error'}`);
    }
    
    return response.result;
}

/**
 * Update policy with new IP address
 * @param {string} policyId - Policy ID to update
 * @param {Object} policyData - Updated policy data
 * @returns {Promise<Object>} - Update response
 */
async function updatePolicy(policyId, policyData) {
    const path = `/accounts/${CLOUDFLARE_ACCOUNT_ID}/access/policies/${policyId}`;
    const response = await makeApiRequest('PUT', path, policyData);
    
    if (!response.success) {
        throw new Error(`Failed to update policy: ${response.errors?.[0]?.message || 'Unknown error'}`);
    }
    
    return response.result;
}

/**
 * Update IP condition in policy
 * @param {Object} policy - Policy object
 * @param {string} newIp - New IP address to set
 * @returns {Object} - Updated policy
 */
function updatePolicyIp(policy, newIp) {
    const updatedPolicy = JSON.parse(JSON.stringify(policy)); // Deep copy
    
    // Look for IP conditions in include array
    if (updatedPolicy.include && Array.isArray(updatedPolicy.include)) {
        for (let condition of updatedPolicy.include) {
            if (condition.ip && condition.ip.ip) {
                // Handle both string and array cases
                if (typeof condition.ip.ip === 'string') {
                    condition.ip.ip = `${newIp}/32`;
                } else if (Array.isArray(condition.ip.ip)) {
                    condition.ip.ip = [`${newIp}/32`];
                }
                return updatedPolicy;
            }
        }
    }
    
    // Look for IP conditions in exclude array
    if (updatedPolicy.exclude && Array.isArray(updatedPolicy.exclude)) {
        for (let condition of updatedPolicy.exclude) {
            if (condition.ip && condition.ip.ip) {
                // Handle both string and array cases
                if (typeof condition.ip.ip === 'string') {
                    condition.ip.ip = `${newIp}/32`;
                } else if (Array.isArray(condition.ip.ip)) {
                    condition.ip.ip = [`${newIp}/32`];
                }
                return updatedPolicy;
            }
        }
    }
    
    throw new Error('No IP condition found in policy');
}

/**
 * Main function
 */
async function main() {
    // Get command line arguments
    const args = process.argv.slice(2);
    
    if (args.length !== 2) {
        console.error('Usage: node updatePolicy.js <policy_id> <domain>');
        console.error('');
        console.error('Environment variables required:');
        console.error('  CLOUDFLARE_API_TOKEN - Your Cloudflare API token');
        console.error('  CLOUDFLARE_ACCOUNT_ID - Your Cloudflare account ID');
        process.exit(1);
    }
    
    const [policyId, domain] = args;
    
    // Validate environment variables
    if (!CLOUDFLARE_API_TOKEN) {
        console.error('Error: CLOUDFLARE_API_TOKEN environment variable is required');
        process.exit(1);
    }
    
    if (!CLOUDFLARE_ACCOUNT_ID) {
        console.error('Error: CLOUDFLARE_ACCOUNT_ID environment variable is required');
        process.exit(1);
    }
    
    try {
        // Step 1: Resolve domain to IP
        console.log(`Resolving IP for ${domain}...`);
        const resolvedIp = await resolveDomain(domain);
        console.log(`Resolved IP for ${domain}: ${resolvedIp}`);
        
        // Step 2: Fetch current policy
        console.log(`Fetching policy ${policyId}...`);
        const currentPolicy = await fetchPolicy(policyId);
        console.log(`Fetched policy ${policyId} successfully.`);
        
        // Step 3: Update policy with new IP
        const updatedPolicy = updatePolicyIp(currentPolicy, resolvedIp);
        
        // Step 4: Check if policy actually changed
        const currentPolicyJson = JSON.stringify(currentPolicy, null, 2);
        const updatedPolicyJson = JSON.stringify(updatedPolicy, null, 2);
        
        if (currentPolicyJson === updatedPolicyJson) {
            console.log('No changes detected. Policy is already up to date.');
        } else {
            // Step 5: Send updated policy to Cloudflare
            console.log('Updating IP in policy...');
            await updatePolicy(policyId, updatedPolicy);
            console.log('Policy updated successfully.');
        }
        
    } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exit(1);
    }
}

// Run the script
if (require.main === module) {
    main();
}

module.exports = {
    resolveDomain,
    fetchPolicy,
    updatePolicy,
    updatePolicyIp
}; 