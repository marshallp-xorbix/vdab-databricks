-- VDAB Marketplace companion setup SQL
-- Run in the Lakebase PostgreSQL SQL Editor on the exact project/branch/database
-- bound to the VDAB App as resource key `postgres` with Can connect and create.
-- Replace APP_SERVICE_PRINCIPAL_CLIENT_ID with the installed App's service_principal_client_id.

SELECT current_database(), current_user;

SELECT rolname
FROM pg_roles
WHERE rolname = 'APP_SERVICE_PRINCIPAL_CLIENT_ID';

GRANT USAGE, CREATE ON SCHEMA public TO "APP_SERVICE_PRINCIPAL_CLIENT_ID";

SELECT
  has_schema_privilege('APP_SERVICE_PRINCIPAL_CLIENT_ID', 'public', 'USAGE') AS can_use_schema,
  has_schema_privilege('APP_SERVICE_PRINCIPAL_CLIENT_ID', 'public', 'CREATE') AS can_create_tables;
