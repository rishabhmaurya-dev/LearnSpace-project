# Lesson 9 — Replication, Sharding & Transactions

## Topic

Replication, Sharding & Transactions

## Definition

Replication keeps copies of the same data on several MongoDB servers so an application can keep working when one server fails. A replica set is a group of members that share data. One member is the primary and accepts writes, while secondary members copy data from it. An automatic election chooses a new primary if the current one becomes unavailable.

Sharding solves a different problem. It spreads data across several machines so a system can scale horizontally when one server cannot handle the data size or traffic. A sharded cluster uses shards for data, mongos routers for requests, and config servers for metadata. A good shard key decides how documents are distributed.

A transaction lets several operations succeed or fail together. MongoDB sessions support startTransaction, commitTransaction, and abortTransaction. With snapshot isolation, the operations in a transaction read a consistent view of data. Transactions are powerful but slower than single document writes, so they are used only when several changes must be atomic.

## Detailed Meaning

High availability means a system stays available even when part of it fails. Data redundancy means the same data exists in more than one place. A replica set provides both by storing copies on multiple members. Clients normally connect to the whole set, not to one fixed server, so the driver can follow the primary when an election happens.

The primary member receives all write operations. Secondary members apply changes from the primary and can serve reads when read preference allows it. An arbiter is a special member that votes in elections but does not store data. It can help a two-member setup reach a majority, but it cannot replace a real data-bearing member. The oplog is a capped collection of operations on the primary. Secondaries copy the oplog and replay those operations in order, which is the basic replication flow.

An election happens when the primary is unreachable or loses its majority. Eligible members vote based on health, priority, and freshness of data. The member that wins becomes the new primary, and the driver detects the change and reconnects. This automatic failover usually takes seconds. Applications should handle transient errors and retry safe operations because a write may have been sent just before the failure.

Replica set configuration starts with rs.initiate in mongosh. The configuration lists member ids, hostnames, priorities, and voting settings. rs.conf displays that configuration. rs.status shows the current state of each member, including which one is primary, which are secondary, and whether any member is unhealthy. These commands are essential when checking a deployment before an application release.

Read preference controls where the driver sends read operations. The primary mode uses only the primary and is the default. primaryPreferred uses the primary but falls back to a secondary. secondary sends reads only to secondaries. secondaryPreferred prefers secondaries but falls back to the primary. nearest chooses the member with the lowest network latency. Stale data is possible on secondaries because replication takes a small amount of time.

Write concern controls how MongoDB acknowledges a write. The w option says how many members must acknowledge it, and w majority is common for important writes. The j option requires the write to be journaled before acknowledgement. The wtimeout option sets how long the client waits before reporting a write concern error. Read concern controls how fresh or durable the data read must be. Levels such as local, majority, and snapshot protect against reading data that may later be rolled back.

Replication is not a backup. If someone deletes a collection, the delete is replicated to every member. If an application writes bad data, every member stores the bad data. Backups need separate copies such as mongodump output, Atlas snapshots, or exported data stored somewhere else. Replication protects against server failure; backups protect against human mistakes, corruption, and accidental deletion.

Sharding is used for horizontal scaling. Instead of buying one much larger server, you add more machines and divide data among them. A sharded cluster has three main parts. Shards store the actual data, often as replica sets. Mongos routers receive client requests and send them to the right shard. Config servers store metadata that describes which data lives on which shard. Applications connect to mongos, not directly to individual shards.

The shard key is the field or fields used to split documents. MongoDB groups documents into chunks based on shard key values. A balancer moves chunks between shards when distribution becomes uneven. Ranged sharding sends nearby key values to the same chunk, which helps range queries but can create hotspots. Hashed sharding hashes the key value to spread writes more evenly, but it does not help range queries as much. Zones can pin certain key ranges to specific shards, which is useful when data must stay near users in a region.

Sharding adds complexity and is not always the right answer. A small dataset, a low write rate, or a simple workload usually works well on one replica set. A shard key that is too coarse can produce one huge chunk, while a monotonically increasing key can send all new writes to one shard. Queries that do not include the shard key may need to fan out to many shards. Cross-shard operations are slower and harder to reason about, so you should measure before sharding.

Transactions provide ACID behavior across multiple operations. ACID means atomicity, consistency, isolation, and durability. A session represents a client conversation with the server. You call session.startTransaction, perform reads and writes with the session option, then call session.commitTransaction. If anything fails, session.abortTransaction rolls the changes back. Snapshot isolation means the transaction sees a consistent snapshot and does not see partial changes from other operations.

Every transaction has a time limit, and long transactions can fail or block other work. Transactions also cost more than single document operations because the server coordinates locks, oplog entries, and commit records. Use them when several related changes must all succeed, such as moving a record between two collections or updating an order and its inventory. Do not use them for simple inserts that a single document update can handle. Used carefully, transactions give correctness where replication and sharding alone are not enough.

## Example

A session moves a completed enrollment between two collections and then checks replica set status:

```javascript
import { MongoClient, ObjectId } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();

const status = await client.db("admin").command({ replSetGetStatus: 1 });
console.log("Primary state:", status.myState);

const session = client.startSession();
try {
  session.startTransaction({
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority", j: true, wtimeout: 5000 },
  });

  const active = client.db("school").collection("activeEnrollments");
  const archive = client.db("school").collection("archivedEnrollments");

  const enrollment = await active.findOne(
    { _id: new ObjectId(process.env.ENROLLMENT_ID), status: "completed" },
    { session },
  );

  if (!enrollment) {
    throw new Error("No completed enrollment found");
  }

  await archive.insertOne({ ...enrollment, archivedAt: new Date() }, { session });
  await active.deleteOne({ _id: enrollment._id }, { session });
  await session.commitTransaction();
} catch (error) {
  if (session.inTransaction()) {
    await session.abortTransaction();
  }
  throw error;
} finally {
  session.endSession();
  await client.close();
}
```

## Code Example

```javascript
import { MongoClient, ObjectId } from "mongodb";

const uri = process.env.MONGODB_URI;
const enrollmentId = process.env.ENROLLMENT_ID;

if (!uri || !enrollmentId) {
  throw new Error("MONGODB_URI and ENROLLMENT_ID are required");
}

const client = new MongoClient(uri);

async function transferEnrollment(id) {
  if (!ObjectId.isValid(id)) {
    throw new Error("Invalid enrollment id");
  }

  const session = client.startSession();

  try {
    session.startTransaction({
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority", j: true, wtimeout: 5000 },
    });

    const db = client.db("school");
    const active = db.collection("activeEnrollments");
    const archive = db.collection("archivedEnrollments");

    const enrollment = await active.findOne(
      { _id: new ObjectId(id), status: "completed" },
      { session },
    );

    if (!enrollment) {
      throw new Error("Completed enrollment not found");
    }

    await archive.insertOne({ ...enrollment, archivedAt: new Date() }, { session });
    await active.deleteOne({ _id: enrollment._id }, { session });
    await session.commitTransaction();

    return enrollment._id;
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    throw error;
  } finally {
    session.endSession();
  }
}

async function main() {
  await client.connect();

  const status = await client.db("admin").command({ replSetGetStatus: 1 });
  console.log("Replica set:", status.set, "state:", status.myState);

  const movedId = await transferEnrollment(enrollmentId);
  console.log("Archived enrollment:", movedId.toString());
}

main()
  .catch((error) => {
    console.error("Transfer failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await client.close();
  });
```

## Code Explanation

The script imports MongoClient and ObjectId from the official driver. It requires both MONGODB_URI and ENROLLMENT_ID from the environment before it creates a client. This check prevents confusing errors later when the connection string or the id is missing.

The transferEnrollment function first checks the id with ObjectId.isValid. It then starts a session from the connected client. A session is required for a transaction because every operation must carry the session option so MongoDB knows that the operations belong to the same logical unit of work.

startTransaction configures readConcern at snapshot level and writeConcern with w majority, journaling enabled, and a wtimeout of five seconds. Snapshot read concern gives the transaction a consistent view. Majority write concern waits for most replica set members, which makes the committed change durable. The timeout stops the script from waiting forever if the set cannot reach majority.

Inside the try block, the script selects the school database and two collections. It finds a completed enrollment in activeEnrollments using the session. If no document matches, it throws an error. The if check is important because archive.insertOne would otherwise create bad data based on a missing result.

The insert into archivedEnrollments and the delete from activeEnrollments both pass the session option. They are two separate operations, but the transaction makes them atomic. Either both changes are committed, or neither is kept. The archivedAt field records when the move happened.

If any operation throws, the catch block checks session.inTransaction and calls abortTransaction when needed. Aborting rolls back every write in the transaction. The finally block ends the session, which frees the server session resource whether the work succeeded or failed.

In main, client.connect opens the pool, and replSetGetStatus reports replica set information. This command is the driver equivalent of rs.status and confirms that the script is connected to a replica set. After the transfer, the returned ObjectId is printed as a string.

The outer catch prints a short message and sets a failure exit code. The final block closes the MongoClient so the Node.js process can exit cleanly. The whole example shows how replication status, sessions, transactions, snapshot isolation, and careful cleanup work together in a realistic script.

## Video

[Watch Replication, Sharding & Transactions in Hindi](https://youtu.be/bSulWZtc2n8?si=hT41E1LEA-zQKQOk)

## Notes

[Download Lesson 9 Notes PDF](https://learnspace-kappa.vercel.app/notes/MONGO-L9.pdf)
