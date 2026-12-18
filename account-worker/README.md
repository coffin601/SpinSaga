# Spin Saga Account Worker

Cloudflare Worker + D1 backend for private username/password accounts, recovery, and cross-device cloud saves. The official Spin Saga site uses this service to restore progress after sign-in. See [SETUP.txt](./SETUP.txt) for deployment and security instructions. Apply [schema.sql](./schema.sql) to the D1 database before deploying.

Do not commit your `OWNER_RECOVERY_KEY`, account database contents, or user credentials to source control.
