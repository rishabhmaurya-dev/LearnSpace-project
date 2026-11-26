# Lesson 3 — CRUD Operations: Create & Read

## Topic

CRUD Operations: Create & Read

## Definition

CRUD stands for Create, Read, Update, and Delete. These are the four basic operations used with stored data. In this lesson, the focus is on Create and Read, which are performed in MongoDB with insertOne, insertMany, find, and findOne.

insertOne and insertMany add documents to a collection and return result objects that tell whether the write was acknowledged. find and findOne read documents and support filters, projections, sorting, limiting, skipping, counting, and cursor iteration.

Understanding these operations helps a developer build the first working part of any MongoDB application: saving data and reading it back correctly.

## Detailed Meaning

CRUD is a short name for the four basic actions performed on data: Create, Read, Update, and Delete. Create adds new data, Read gets existing data, Update changes data, and Delete removes data. This lesson explains Create and Read, while Update and Delete are covered later.

The insertOne method inserts a single document into a collection. It returns an InsertOneResult object. This object usually contains an acknowledged field and an insertedId field. acknowledged tells whether MongoDB confirmed the write, and insertedId stores the _id value of the new document.

The insertMany method inserts several documents in one call. It accepts an array of documents and returns an InsertManyResult object with acknowledged and insertedIds fields. An acknowledged write means the server confirmed the write before the result was returned. This gives more confidence that the data was stored successfully.

MongoDB inserts can be ordered or unordered. With ordered inserts, MongoDB writes documents one by one and stops at the first error. With unordered inserts, MongoDB continues with the remaining documents after an error. A duplicate key error happens when a write tries to use the same unique key value twice, such as the same _id or the same value in a unique index.

The find method returns a cursor that can provide all matching documents. The findOne method returns only one matching document, or null if nothing matches. An empty filter written as {} matches every document in the collection, so it should be used carefully on large collections.

A query filter is an object that describes the condition for selecting documents. A filter such as { genre: "Database" } matches documents whose genre field equals Database. Filters can check nested fields, values inside arrays, and conditions such as greater than or less than by using query operators.

Projection controls which fields are returned. Inclusion projection uses 1 to keep selected fields, such as { title: 1, author: 1 }. Exclusion projection uses 0 to remove fields, such as { pages: 0 }. The _id field is included by default, so it must be set to 0 if it is not needed. In most cases, inclusion and exclusion are not mixed except for _id.

Sorting arranges results by a field. A value of 1 means ascending order, and a value of -1 means descending order. limit restricts the number of returned documents, and skip moves past a number of documents. Pagination uses both: for page 3 with 10 documents per page, the query uses skip(20).limit(10). A stable sort field should be included so page results do not change order.

countDocuments returns an exact count and can use a filter. estimatedDocumentCount returns an approximate count from collection metadata and is faster because it does not scan documents and does not accept a filter. distinct returns the unique values found in one field, such as all unique genres in a books collection.

A cursor is a readable object returned by find. MongoDB does not always load every matching document at once. The cursor delivers documents in batches as the application asks for them. Common cursor methods include toArray to get all results as an array, forEach to process each document, hasNext to check whether another document exists, and next to read the next document.

Cursors can time out after a period of inactivity, and they are closed when their results are exhausted. Good read performance comes from selective filters, indexes on commonly queried fields, projections that return only needed fields, and careful use of skip for deep pages. Large toArray calls should be avoided when a collection has many documents, and explain can help study slow queries.

## Example

A library collection stores books, and the query returns only a few useful fields from recent programming books:

```javascript
use libraryDB

db.createCollection("books")

db.books.insertMany([
  { title: "MongoDB Basics", author: "Asha Rao", genre: "Database", year: 2024 },
  { title: "JavaScript Deep Dive", author: "Ravi Kumar", genre: "Programming", year: 2025 },
  { title: "Node.js Projects", author: "Meera Iyer", genre: "Programming", year: 2023 }
])

db.books.find({ genre: "Programming" }, { title: 1, author: 1, year: 1, _id: 0 }).sort({ year: -1 }).limit(2)
```

## Code Example

```javascript
use libraryDB

db.createCollection("books")
db.books.createIndex({ bookId: 1 }, { unique: true })

const oneResult = db.books.insertOne({
  bookId: "B000",
  title: "Learning MongoDB",
  author: "Nina Patel",
  genre: "Database",
  year: 2022,
  price: 350,
  available: true,
  tags: ["mongodb", "beginners"]
})

oneResult.acknowledged
oneResult.insertedId

const manyResult = db.books.insertMany([
  { bookId: "B001", title: "MongoDB Basics", author: "Asha Rao", genre: "Database", year: 2024, price: 399, available: true, tags: ["mongodb", "nosql"] },
  { bookId: "B002", title: "JavaScript Deep Dive", author: "Ravi Kumar", genre: "Programming", year: 2025, price: 450, available: true, tags: ["javascript", "web"] },
  { bookId: "B003", title: "Node.js Projects", author: "Meera Iyer", genre: "Programming", year: 2023, price: 320, available: false, tags: ["nodejs", "backend"] },
  { bookId: "B004", title: "Data Modeling Guide", author: "Arjun Nair", genre: "Database", year: 2021, price: 280, available: true, tags: ["modeling", "mongodb"] }
], { ordered: false })

manyResult.acknowledged
manyResult.insertedIds

try {
  db.books.insertOne({ bookId: "B001", title: "Duplicate Book" })
} catch (error) {
  print("Insert failed: " + error.codeName)
}

db.books.findOne({ bookId: "B001" }, { title: 1, author: 1, _id: 0 })

db.books.find({ year: { $gte: 2023 } }, { title: 1, year: 1, _id: 0 }).sort({ year: -1 }).limit(2)

db.books.find({}, { title: 1, genre: 1 }).sort({ title: 1 }).skip(1).limit(2)

db.books.countDocuments({ available: true })
db.books.estimatedDocumentCount()
db.books.distinct("genre")

const cursor = db.books.find({ available: true }, { title: 1, _id: 0 }).sort({ title: 1 })

while (cursor.hasNext()) {
  printjson(cursor.next())
}
```

## Code Explanation

The command use libraryDB selects the working database. The createCollection call creates the books collection before documents are inserted.

The createIndex call creates a unique index on bookId. This means no two books can have the same bookId. It also makes equality queries on bookId faster.

The insertOne call adds one book document and stores the result in oneResult. The acknowledged field shows that MongoDB confirmed the write, and insertedId shows the generated _id value.

The insertMany call adds four documents at once. The option ordered false tells MongoDB to continue with later documents if one document fails. The result object contains an insertedIds list that maps each successful insert to its _id.

The try and catch block tries to insert a duplicate bookId. Because bookId has a unique index, MongoDB returns a duplicate key error. The catch block prints the error name instead of stopping the whole script.

The findOne call reads the book with bookId B001. Its projection returns only title and author, and hides _id. This is an example of a precise read using a unique field.

The next find call uses the filter year greater than or equal to 2023. It returns only title and year, sorts by year in descending order, and limits the result to two documents.

The find with an empty filter matches all documents. skip(1) skips the first sorted document and limit(2) returns the next two. This is the basic pattern for pagination, where larger page numbers use larger skip values.

countDocuments counts available books exactly, while estimatedDocumentCount gives a fast estimate for the collection. distinct returns unique genre values such as Database and Programming.

The final find creates a cursor for available books. hasNext checks whether another document exists, and next reads one document at a time with printjson. This is safer than toArray for large results and avoids keeping all documents in memory. Active cursors should be consumed in time because they can time out when idle, and selective filters with indexes help reads stay fast.

## Video

[Watch CRUD Operations: Create & Read in Hindi](https://youtu.be/9Om0FMBz1yU?si=mizINNG8kdq-zkhn)

## Notes

[Download Lesson 3 Notes PDF](https://learnspace-kappa.vercel.app/notes/MONGO-L3.pdf)
