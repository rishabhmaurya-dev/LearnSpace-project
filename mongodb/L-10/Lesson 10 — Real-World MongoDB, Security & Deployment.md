# Lesson 10 — Real-World MongoDB, Security & Deployment

## Topic

Real-World MongoDB, Security & Deployment

## Definition

Real-world MongoDB work means running a database that is secure, observable, backed up, and easy to change. A production project keeps configuration outside source code, creates one shared connection with a sensible pool, validates data, handles errors, and logs useful events without exposing secrets. The application code is organized into clear layers such as models, services, routes, and jobs.

Security starts with authentication, strong passwords, roles, TLS/SSL encryption in transit, IP allow lists, and encryption at rest. The principle of least privilege gives each user only the permissions needed for the job. Audit logs record important actions, and careful key management protects encryption keys. A secure deployment is checked regularly, not only once at launch.

Deployment and operations include choosing a hosting platform such as MongoDB Atlas, testing restore procedures, watching metrics, building indexes safely, and performing rolling upgrades. Backups, monitoring, and tested recovery plans protect the system when mistakes or failures happen. Good production habits reduce downtime and make problems easier to diagnose.

## Detailed Meaning

A production project architecture separates responsibilities. Models define document shapes and validation. Services or repositories contain database queries. Controllers or route handlers manage requests and responses. A config module reads environment variables, and a database module creates one MongoClient for the whole process. Background jobs handle work such as cleanup or reports. This structure makes code easier to test because database logic is not mixed into every route.

Authentication verifies the identity of a client. MongoDB can create users with roles such as read, readWrite, dbOwner, userAdmin, and clusterAdmin. A read role allows queries only. readWrite allows reads and writes on one database. dbOwner can manage a database, userAdmin can manage users and roles, and clusterAdmin can manage the whole cluster. The least privilege principle means giving an application the smallest role that works, for example readWrite on only its own database.

MongoDB commonly uses SCRAM, which stands for Salted Challenge Response Authentication Mechanism. SCRAM proves that a client knows the password without sending the plain password over the network. TLS/SSL adds encryption in transit so data cannot be read easily while it travels between the application and the database. IP allow lists restrict which addresses may connect. In Atlas, network access rules and database users are configured before the application receives its connection URI.

Encryption at rest protects data files stored on disk. Field-level encryption goes further by encrypting specific sensitive fields such as national id numbers or payment details before they are stored. Only applications with the correct keys can decrypt those fields. Audit logs record actions such as user creation, role changes, and authentication attempts. Together, these controls help meet security requirements and make investigations possible after an incident.

Backups are separate copies of data that can be restored. mongodump creates a binary export of a database, and mongorestore reads that export back into MongoDB. mongoexport writes collection data to JSON or CSV, while mongoimport loads such files. Atlas snapshots provide managed point-in-time recovery, which can restore data to a chosen moment. A backup is only useful if the restore procedure is tested regularly on a separate environment.

Monitoring tells you how the database behaves under real traffic. Atlas metrics show CPU, memory, connections, operations, replication lag, and query latency. The mongostat tool gives a live view of inserts, queries, updates, deletes, and connections. The mongotop tool shows time spent reading and writing per collection. Alerts should be configured for low disk space, high latency, or unusual connection counts so problems are found before users report them.

Connection pooling reuses a set of open connections instead of opening a new connection for every request. In the Node.js driver, one MongoClient should be created at startup and reused. Options such as maxPoolSize, minPoolSize, maxIdleTimeMS, and serverSelectionTimeoutMS control the pool. Secrets such as the URI, username, password, and backup path belong in environment variables or a secret manager. They should never be printed in logs or committed to a repository.

Index builds in production need care. An index with poor field choices can waste disk space and slow writes. Build indexes on a staging database first, use rolling builds where available, and watch the server during large builds. The explain method helps confirm that queries use the intended index. Rolling upgrades update members one at a time so the replica set stays available. Before upgrading, check version compatibility and take a backup.

MongoDB Atlas simplifies deployment by managing replica sets, backups, monitoring, patches, and network settings. You choose a cluster size and region, create a database user, allow the application IP addresses, and copy the provided URI into the application environment. Private endpoints or VPC peering can keep traffic off the public internet. Staging and production should use separate clusters so testing never damages live data.

Error handling and logging make production systems understandable. Database calls should be wrapped in try catch blocks. Validation should reject bad input before it reaches queries. Logs should include timestamps, request ids, operation names, and short error messages, but never passwords, tokens, or full connection strings. Automated tests cover schema validation, query behavior, error paths, and restore steps. A small set of reliable tests catches many deployment mistakes.

A performance best practices checklist keeps common issues visible. Use indexes that match frequent filters and sorts. Project only needed fields. Limit and paginate large results. Avoid unbounded scans and unnecessary populate calls. Keep documents small enough for the working set. Review slow query logs, monitor index usage, and recheck shard keys if a cluster grows. Performance work should be measured, not guessed.

Common production mistakes include leaving authentication disabled, hardcoding credentials, skipping backups, never testing a restore, creating indexes blindly during peak traffic, sharding before it is needed, using long transactions for simple work, and ignoring monitoring alerts. Another mistake is opening a new client for every request, which exhausts connections. A careful deployment avoids these problems through clear architecture, least privilege, tested recovery, pooling, observability, and regular review.

## Example

A connection module reuses one pooled client, handles shutdown signals, and starts a mongodump backup:

```javascript
import { MongoClient } from "mongodb";
import { execFileSync } from "node:child_process";

const client = new MongoClient(process.env.MONGODB_URI, {
  maxPoolSize: 20,
  minPoolSize: 2,
  retryWrites: true,
});

export async function getDb() {
  await client.connect();
  return client.db(process.env.MONGODB_DB);
}

process.once("SIGTERM", async () => {
  await client.close();
  process.exit(0);
});

execFileSync("mongodump", [
  "--uri",
  process.env.MONGODB_URI,
  "--db",
  process.env.MONGODB_DB,
  "--out",
  "./backups",
]);
```

## Code Example

```javascript
import { MongoClient } from "mongodb";
import { execFileSync } from "node:child_process";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB;

if (!uri || !dbName) {
  throw new Error("MONGODB_URI and MONGODB_DB are required");
}

const client = new MongoClient(uri, {
  maxPoolSize: 20,
  minPoolSize: 2,
  maxIdleTimeMS: 30000,
  serverSelectionTimeoutMS: 5000,
  retryWrites: true,
  appName: "lms-api",
});

let connected = false;

export async function getDb() {
  if (!connected) {
    await client.connect();
    connected = true;
    console.log("MongoDB connected");
  }

  return client.db(dbName);
}

export async function closeDb() {
  if (connected) {
    await client.close();
    connected = false;
    console.log("MongoDB connection closed");
  }
}

export function backupDatabase() {
  const output = process.env.BACKUP_DIR || "./backups";

  execFileSync("mongodump", ["--uri", uri, "--db", dbName, "--out", output], {
    stdio: "inherit",
  });

  console.log(`Backup written to ${output}`);
}

async function shutdown(signal) {
  console.log(`Received ${signal}`);
  try {
    await closeDb();
    process.exit(0);
  } catch (error) {
    console.error("Shutdown failed:", error.message);
    process.exit(1);
  }
}

process.once("SIGINT", () => {
  shutdown("SIGINT");
});

process.once("SIGTERM", () => {
  shutdown("SIGTERM");
});

async function main() {
  const db = await getDb();
  const count = await db.collection("users").countDocuments();
  console.log(`User count: ${count}`);

  if (process.env.RUN_BACKUP === "true") {
    backupDatabase();
  }
}

main()
  .then(closeDb)
  .catch(async (error) => {
    console.error("Application error:", error.message);
    process.exitCode = 1;
    await closeDb();
  });
```

## Code Explanation

The script imports MongoClient from the driver and execFileSync from the Node.js child process module. It requires MONGODB_URI and MONGODB_DB at startup. Checking configuration early is a production habit because missing secrets should fail fast with a clear message.

The MongoClient options show connection pooling. maxPoolSize caps the number of simultaneous connections, minPoolSize keeps a few ready, and maxIdleTimeMS closes connections that are idle too long. serverSelectionTimeoutMS avoids waiting forever when no server is available. retryWrites allows safe writes to be retried, and appName helps identify this application in monitoring tools.

The connected flag makes getDb connect only once. Every later call reuses the same client and database object. This is important because creating a client per request can exhaust connections and harm the whole deployment. The database name comes from the environment, so the same code can point at staging or production.

closeDb checks the flag before calling client.close. This prevents duplicate close attempts from the normal end of the script and from signal handlers. backupDatabase runs mongodump with the URI, database name, and output directory from the environment. Using execFileSync passes arguments directly instead of building a shell command, which is safer.

The shutdown function listens for SIGINT and SIGTERM. These signals are sent when a container or process manager stops the application. Logging the signal, closing MongoDB, and then exiting gives the driver time to finish cleanly. This is graceful shutdown.

The main function gets the database, counts users, and runs a backup only when RUN_BACKUP is true. Keeping backup behavior behind an environment flag avoids accidental dumps during ordinary startup. The output is a small log line that does not print the URI or credentials.

The final promise chain handles both success and failure. On success, closeDb releases the pool. On failure, the error message is logged and closeDb still runs before the process ends. This pattern combines environment configuration, pooling, careful logging, backup commands, and graceful shutdown in one realistic production-style module.

## Video

[Watch Real-World MongoDB, Security & Deployment in Hindi](https://youtu.be/47VQrKCsdt4?si=GRcEsWBcvTmRIPG5)

## Notes

[Download Lesson 10 Notes PDF](https://learnspace-kappa.vercel.app/notes/MONGO-L10.pdf)
