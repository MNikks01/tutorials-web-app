/**
 * AWS EC2 Metadata Service Helper
 * Retrieves instance metadata when running on EC2
 * Module 02: EC2 & Backend Deployment
 *
 * The IMDSv2 (Instance Metadata Service v2) is the secure way
 * to get EC2 instance information from within the instance.
 */

const http = require('http');

/**
 * Get a token for IMDSv2 (required for secure metadata access)
 */
async function getIMDSToken() {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: '169.254.169.254',
      path: '/latest/api/token',
      method: 'PUT',
      headers: {
        'X-aws-ec2-metadata-token-ttl-seconds': '21600', // 6 hours
      },
      timeout: 1000, // 1 second timeout — fail fast if not on EC2
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => resolve(data));
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('IMDS timeout — not running on EC2'));
    });

    req.end();
  });
}

/**
 * Get instance metadata value using IMDSv2
 */
async function getMetadata(path) {
  const token = await getIMDSToken();

  return new Promise((resolve, reject) => {
    const options = {
      hostname: '169.254.169.254',
      path: `/latest/meta-data/${path}`,
      method: 'GET',
      headers: {
        'X-aws-ec2-metadata-token': token,
      },
      timeout: 1000,
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => resolve(data));
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Metadata request timeout'));
    });

    req.end();
  });
}

/**
 * Get all useful instance information
 * Returns null if not running on EC2
 */
async function getInstanceInfo() {
  try {
    const [instanceId, instanceType, availabilityZone, publicIp, privateIp] =
      await Promise.all([
        getMetadata('instance-id'),
        getMetadata('instance-type'),
        getMetadata('placement/availability-zone'),
        getMetadata('public-ipv4').catch(() => null),
        getMetadata('local-ipv4'),
      ]);

    return {
      instanceId,
      instanceType,
      availabilityZone,
      region: availabilityZone.slice(0, -1), // us-east-1a → us-east-1
      publicIp,
      privateIp,
    };
  } catch (err) {
    // Not running on EC2 — return null
    return null;
  }
}

/**
 * Get IAM role credentials from EC2 metadata (for debugging only)
 * In practice, the AWS SDK handles this automatically via IAM Role
 */
async function getRoleCredentials() {
  try {
    const roleName = await getMetadata('iam/security-credentials/');
    const credsJson = await getMetadata(`iam/security-credentials/${roleName}`);
    const creds = JSON.parse(credsJson);

    return {
      role: roleName,
      accessKeyId: creds.AccessKeyId,
      // Never log SecretAccessKey or Token in production!
      expiration: creds.Expiration,
    };
  } catch (err) {
    return null;
  }
}

module.exports = { getInstanceInfo, getRoleCredentials, getMetadata };

// Example usage in your health endpoint:
// const { getInstanceInfo } = require('./services/awsMetadata');
//
// app.get('/health', async (req, res) => {
//   const instanceInfo = await getInstanceInfo();
//   res.json({
//     status: 'ok',
//     instance: instanceInfo,  // null if running locally
//     ...
//   });
// });
