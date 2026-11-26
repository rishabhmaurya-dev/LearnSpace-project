# Lesson 1 — MongoDB Introduction & Setup

## Topic

MongoDB Introduction & Setup

## Definition

MongoDB is an open-source, document-oriented NoSQL database. It stores data in flexible documents that look like JSON objects. These documents are grouped into collections, which are similar to tables in a relational database.

NoSQL means not only SQL. It is a broad term for databases that do not store all data in fixed rows and columns. MongoDB is popular because it allows developers to store nested data, change fields easily, and scale applications when data grows.

MongoDB can be used as a cloud service through MongoDB Atlas or installed locally on a computer. Developers interact with it using the mongosh shell or a graphical tool called MongoDB Compass.

## Detailed Meaning

MongoDB is a database system used to store, manage, and retrieve application data. It is called document-oriented because the main unit of storage is a document, not a table row.

A document is a record made of field and value pairs. A student document can have a name, email, course, fees, and a list of skills. MongoDB stores these documents internally in a binary format called BSON, which supports many useful data types.

NoSQL means not only SQL. Relational databases such as MySQL and PostgreSQL store data in tables with a fixed structure. NoSQL databases use other models, such as documents, key-value pairs, graphs, and wide columns. MongoDB follows the document model.

Developers choose NoSQL when application data changes quickly or does not fit neatly into rows and columns. A learning platform may add new fields for quizzes, certificates, and progress reports. With a flexible database, these fields can be added without rewriting a strict table structure.

MongoDB began in 2007 as a project by 10gen, which later became MongoDB Inc. The first public release came in 2009. The name MongoDB is linked to the word humongous, meaning very large. It became popular because it is easy for JavaScript developers to use, supports rich queries, and works well with modern web applications.

Flexible schema is a key MongoDB feature. Documents in the same collection do not need to have exactly the same fields. One student document can include a phone number, while another can include a guardian name. This makes changes easier during early development and when requirements vary.

MongoDB focuses on high performance. Related information can be stored inside one document, so the database can often read one document instead of joining many tables. Indexes, efficient storage, and in-memory access also help queries run quickly.

MongoDB supports scalability. Replica sets keep copies of data for high availability and read scaling. Sharding splits data across multiple servers when the data set becomes very large. MongoDB Atlas can manage much of this infrastructure for a team.

MongoDB also provides rich queries. Developers can filter documents, select fields, sort results, limit output, run aggregations, search text, work with geospatial data, and create indexes. These features make it useful for more than simple storage.

The SQL-to-MongoDB mapping is simple to remember. A SQL table is like a MongoDB collection. A SQL row is like a MongoDB document. A SQL column is like a MongoDB field. Instead of using many JOIN operations, related data is often embedded inside a document. When a real lookup is needed, MongoDB provides the $lookup aggregation stage.

MongoDB is used in many modern applications. An LMS can store courses, lessons, students, and progress records. An e-commerce site can store products, carts, orders, and customers. Catalogs can store items with different attributes. Applications can store logs and events. Real-time apps can store messages, notifications, and activity feeds.

For setup, MongoDB Atlas gives a managed cloud cluster through a browser, while a local installation runs MongoDB on the developer machine. mongosh is the modern command-line shell used to run database commands. MongoDB Compass is a graphical interface for exploring databases, collections, and documents. Common shell commands include show dbs to list databases, use dbName to select or create a working database, db.createCollection to create a collection, show collections to list collections, and db.dropDatabase to delete the current database. Database and collection names should be short, clear, and valid; avoid empty names, special characters such as / and $, and names starting with system.

## Example

A course platform wants to create a database, add a student collection, insert one student document, and read it back in mongosh:

```javascript
use coursePlatform

db.createCollection("students")

db.students.insertOne({
  studentId: "STU1001",
  name: "Aisha Khan",
  email: "aisha@example.com",
  course: "MongoDB Basics",
  enrolledOn: new Date("2026-02-14"),
  active: true,
  skills: ["JavaScript", "Node.js"]
})

db.students.findOne({ studentId: "STU1001" }, { name: 1, course: 1, _id: 0 })
```

## Code Example

```javascript
use coursePlatform

db.createCollection("students")
show collections

db.students.insertOne({
  studentId: "STU1001",
  name: "Aisha Khan",
  email: "aisha@example.com",
  course: "MongoDB Basics",
  enrolledOn: new Date("2026-02-14"),
  active: true,
  skills: ["JavaScript", "Node.js"]
})

db.students.findOne({ studentId: "STU1001" }, { name: 1, course: 1, active: 1, _id: 0 })

db.students.find({ active: true }, { name: 1, course: 1, _id: 0 })
```

## Code Explanation

The command use coursePlatform selects a database with that name. If the database does not exist yet, MongoDB does not create it immediately; it is created when the first collection or document is written.

The command db.createCollection("students") explicitly creates a collection inside the selected database. This is useful when you want to set collection options or make the structure clear before inserting data.

The show collections command lists the collections in the current database. After the create command, students appears in that list.

The db.students.insertOne method adds one document to the students collection. The document contains a studentId, name, email, course, enrollment date, active flag, and skills array.

The date value is created with new Date, and the skills value is an array. This shows that a MongoDB document can store more than plain text values in separate columns.

MongoDB automatically adds an \_id field when it is not provided in the inserted document. This field uniquely identifies the document inside the collection.

The findOne method returns the first matching document. The filter { studentId: "STU1001" } looks for that exact student. The projection { name: 1, course: 1, active: 1, \_id: 0 } asks MongoDB to return only those fields.

The final find method returns all active students. It uses a filter on the active field and a projection to keep the result small. Together, these commands show the basic setup flow of selecting a database, creating a collection, inserting data, and querying data.

## Video

[Watch MongoDB Introduction & Setup in Hindi](https://youtu.be/Nx2ZeONapmo?si=eM9VjeluWSfzMuA2)

## Notes

[Download Lesson 1 Notes PDF](https://learnspace-kappa.vercel.app/notes/MONGO-L1.pdf)
