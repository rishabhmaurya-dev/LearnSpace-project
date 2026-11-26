# Lesson 6 — Indexes & Query Performance

## Topic

Indexes & Query Performance

## Definition

An index is a small sorted data structure that stores selected field values together with pointers to the full documents. MongoDB uses it to find matching documents without reading every document in a collection. Without a useful index, a query usually performs a collection scan.

Indexes make reads faster, but they are not free. Every insert, update and delete must also update each index that covers the changed field. Too many indexes can slow down writes and use extra storage space.

Choosing good indexes means looking at the queries your application runs most often. A useful index reduces the number of index keys and full documents that MongoDB has to examine for each query.

## Detailed Meaning

Indexes are needed because scanning every document becomes slow as a collection grows. A query on a small collection can be fine without an index, but the same query on millions of documents needs a faster path. An index works like the index at the back of a book because it points directly to where the information lives.

Most MongoDB indexes use a B-tree structure. Values are kept in sorted order inside tree nodes, so MongoDB can move through the tree to the right range instead of reading documents one by one. The tree stays balanced as data is added and removed, which keeps lookups predictable.

Every collection has a default index on the \_id field. This index is unique and cannot be dropped. When you insert a document without an \_id, MongoDB creates one for you, and the default index makes finding that document very fast.

A single field index stores values of one field. It supports equality queries and range queries on that field, and it can also help with sorting. You create it with createIndex, using 1 for ascending order and -1 for descending order.

A compound index stores several fields in one index. Field order is very important. The equality-sort-range rule says to put fields used for equality first, then fields used for sorting, and then fields used for a range. Following this rule lets MongoDB use one index for more parts of a query.

The prefix of a compound index is the leading set of fields. An index on city and age can support a query on city alone, but it cannot efficiently support a query on age alone because age is not a prefix. This is why field order must match the queries you expect.

A multikey index is created automatically when you index an array field. MongoDB stores one index entry for each element of the array. This makes queries that look for a value inside an array fast, but it also creates more index entries and adds work to writes.

A text index supports $text search over string content. You can create a text index on a string field and then search with $text and $search. MongoDB can also return a textScore, so results can be sorted by how relevant they are to the search term.

A hashed index hashes the value of a field and is designed for equality matches. It is often used as a shard key because it spreads values evenly across shards. It cannot support range queries because the original order of values is not kept.

A unique index rejects duplicate values and produces a duplicate key error when another document tries to use the same value. A sparse index includes only documents that have the indexed field. A partial index includes only documents that match a filter expression, which gives more control than a sparse index.

A TTL index stores date values and removes documents automatically after a number of seconds. It is useful for sessions, logs and temporary events. The cleanup task runs in the background from time to time, so removal is not guaranteed at the exact second of expiry.

explain with executionStats shows whether a query used an index. COLLSCAN means MongoDB read the whole collection, while IXSCAN means an index was used. keysExamined counts index keys read and docsExamined counts full documents read. Selectivity describes how well an index narrows results, and hint forces a chosen index when the planner chooses poorly. A covered query is answered entirely from an index because the needed fields are in the index and \_id is excluded. Index intersection can combine two indexes for one query. getIndexes lists indexes, dropIndex removes one, and the database profiler records slow operations for later study.

## Example

Several index types are created on users and events, and explain is used to compare a scan with an indexed query:

```javascript
use appdb

db.users.find({ city: "Pune" }).explain("executionStats")

db.users.createIndex({ email: 1 }, { unique: true })
db.users.createIndex({ city: 1, age: -1 })
db.users.createIndex({ bio: "text" })
db.events.createIndex({ createdAt: 1 }, { expireAfterSeconds: 604800 })

db.users.find({ city: "Pune" }).explain("executionStats")
```

## Code Example

```javascript
use appdb

db.users.drop()
db.events.drop()

db.users.insertMany([
  { _id: 1, email: "asha@example.com", name: "Asha", city: "Pune", age: 32, bio: "Loves hiking and cooking", tags: ["travel", "food"], active: true },
  { _id: 2, email: "ravi@example.com", name: "Ravi", city: "Delhi", age: 26, bio: "Reads books and runs", tags: ["books", "sports"], active: true },
  { _id: 3, email: "meera@example.com", name: "Meera", city: "Pune", age: 41, bio: "Gardening and travel", tags: ["travel", "garden"], active: false },
  { _id: 4, email: "karan@example.com", name: "Karan", city: "Mumbai", age: 22, bio: "Music and hiking", tags: ["music", "travel"], active: true }
])

db.events.insertMany([
  { _id: 1, userId: 1, type: "login", createdAt: new Date() },
  { _id: 2, userId: 2, type: "purchase", createdAt: new Date() }
])

const scanBefore = db.users.find({ city: "Pune" }).explain("executionStats")

db.users.createIndex({ email: 1 }, { unique: true })
db.users.createIndex({ city: 1, age: -1 })
db.users.createIndex({ tags: 1 })
db.users.createIndex({ bio: "text" })
db.users.createIndex({ city: 1 }, { partialFilterExpression: { active: true } })
db.events.createIndex({ userId: 1 }, { hashed: true })
db.events.createIndex({ createdAt: 1 }, { expireAfterSeconds: 604800 })

const scanAfter = db.users.find({ city: "Pune" }).explain("executionStats")

const indexes = db.users.getIndexes()

const covered = db.users.find({ city: "Pune" }, { city: 1, _id: 0 }).hint({ city: 1, age: -1 }).toArray()

const textHits = db.users.find({ $text: { $search: "hiking" } }, { score: { $meta: "textScore" }, name: 1, _id: 0 }).sort({ score: { $meta: "textScore" } }).toArray()

const compound = db.users.find({ city: "Pune", age: { $gte: 30 } }).sort({ age: -1 }).hint({ city: 1, age: -1 }).toArray()

db.setProfilingLevel(1, 100)

db.users.dropIndex({ tags: 1 })

print(scanBefore.queryPlanner.winningPlan)
print(scanAfter.executionStats.totalKeysExamined)
print(scanAfter.executionStats.totalDocsExamined)
print(indexes)
print(covered)
print(textHits)
print(compound)
print(db.getProfilingStatus())
```

## Code Explanation

The script uses an appdb database with users and events collections. The drop calls at the start remove older data so the same script can be run again without duplicate key errors.

The inserted users have different cities, ages, email addresses, bios and tag arrays. This mix makes it possible to test single field, compound, multikey, unique, text, partial and hashed indexes on realistic data.

The scanBefore variable runs explain before any user index is created. Its winning plan should show a COLLSCAN because MongoDB must check each document to find users in Pune.

The createIndex calls then build several indexes. The email index is unique, so duplicate addresses would be rejected. The city and age index is compound with city first, which matches the equality on city and the sort on age used later.

The tags index is a multikey index because tags is an array. The bio index is a text index for $text search. The partial index on city uses a filter so it only includes active users, and the hashed index on userId supports equality lookups of events.

The TTL index on createdAt has expireAfterSeconds set to one week. MongoDB will remove old events in the background. The index does not delete events immediately at the exact moment they become one week old.

The scanAfter explain shows the difference after indexes exist. totalKeysExamined reports how many index keys were read and totalDocsExamined reports how many full documents were read. Lower values usually mean the index is doing its job.

The covered query asks only for city and excludes \_id. Because city is inside the compound index and no other field is needed, MongoDB can answer the query from the index alone. The hint method forces the compound index so you can see that plan clearly.

The textHits query uses $text with $search and sorts by textScore. The compound query uses an equality on city, a range on age and a sort on age, which follows the equality-sort-range rule. The final print statements show the plans, counters, index list and profiling status.

setProfilingLevel enables the database profiler for operations slower than 100 milliseconds. dropIndex removes the tags index to show how an index can be deleted when it is no longer needed.

## Video

[Watch Indexes & Query Performance in Hindi](https://youtu.be/yo6ZXsgsyBA?si=6CTUdffnlMIm5Q4k)

## Notes

[Download Lesson 6 Notes PDF](https://learnspace-kappa.vercel.app/notes/MONGO-L6.pdf)
