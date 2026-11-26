# Lesson 2 — Documents, Collections & BSON

## Topic

Documents, Collections & BSON

## Definition

A MongoDB document is a record made of field and value pairs. Documents look like JSON objects, and one document can contain strings, numbers, dates, arrays, and even other documents. A collection is a group of documents, usually for one type of data such as students or products.

MongoDB stores documents in BSON, which means Binary JSON. BSON is a binary format that keeps the same document-like structure but adds type information and supports more data types than plain JSON.

Collections are schema-less by default, so documents in one collection do not all need the same fields. MongoDB also provides optional validation rules when an application needs stricter control.

## Detailed Meaning

A document is the basic unit of data in MongoDB. It is made of field and value pairs, where the field name is usually text and the value can be a string, number, boolean, date, null, array, or another document. For example, a student document can have name, age, email, address, and skills fields.

Documents in mongosh look very similar to JavaScript objects. This makes them comfortable for JavaScript developers because they can write objects directly in code. A JSON-like document is easy to read, but the database does not store it as raw JSON text on disk.

MongoDB stores documents internally as BSON, which means Binary JSON. BSON is a binary representation of document data. It is not meant for humans to read directly, but it is efficient for a database to store, scan, and send between the server and clients.

BSON is used because it keeps type information. A number, a date, and a string are clearly different in BSON. This allows MongoDB to sort values correctly, index fields properly, and process data faster than if everything were stored as plain text.

BSON supports many useful data types. Common ones include string for text, int for whole numbers, double for decimal numbers, decimal128 for exact decimal values, boolean for true or false, date for dates and times, and null for an empty or missing-like value.

BSON also supports special and structured types. ObjectId is the default identifier type. An array stores an ordered list such as skills or tags. An embedded document stores a nested object such as an address. Binary stores raw bytes such as a small image, and timestamp is used for internal time ordering in MongoDB operations.

JSON and BSON are related but not the same. JSON is a light text format used by many APIs and config files. BSON is a binary format used by MongoDB. JSON is human-readable, while BSON is machine-friendly and supports more types. JSON is often used for import and export, while BSON is used inside the database.

Every MongoDB document should have an \_id field. This field must be unique inside a collection. If you do not provide \_id, MongoDB generates an ObjectId for it. An ObjectId is a 12-byte value made from a timestamp, machine and process information, and a counter. The timestamp part records when it was created, and the counter helps make values created in the same second different.

Embedded documents and arrays help model related data in one place. A student can have an address object inside the document and a skills array with many values. Dot notation is used to reach nested data, such as address.city for a field inside an object, or skills.0 for the first item in an array.

A collection is a group of documents. Collections are schema-less, so one student may have a phone number while another may have a guardian name. Collection names should be clear and valid. A full MongoDB name such as schoolDB.students is called a namespace. Very long names, empty names, names starting with system, and names containing unsafe special characters should be avoided.

A capped collection is a fixed-size collection. When it becomes full, new documents replace the oldest documents. Capped collections keep insertion order and are useful for logs, events, and simple queues where old data can be removed automatically.

Time series collections are designed for data recorded over time, such as sensor readings, metrics, and monitoring values. They store measurements efficiently in time-ordered groups. A view is a read-only collection-like object created from an aggregation query. Views do not store their own documents; they present results from other collections and are useful for simplifying queries or limiting what users can see.

Schema validation can be added with a validator. A common validator uses $jsonSchema to describe required fields and allowed types. validationLevel controls which writes are checked; strict checks all inserts and updates, while moderate checks inserts and only valid updates. validationAction can choose to throw an error or only give a warning.

## Example

A student record can keep an address and skills list in one document, then be validated and queried by a nested field:

```javascript
use schoolDB

db.createCollection("students", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "email", "address"],
      properties: {
        name: { bsonType: "string" },
        email: { bsonType: "string" },
        skills: { bsonType: "array" },
        address: {
          bsonType: "object",
          required: ["city"],
          properties: {
            city: { bsonType: "string" }
          }
        }
      }
    }
  },
  validationLevel: "strict"
})

db.students.insertOne({
  name: "Ravi Kumar",
  email: "ravi@example.com",
  address: { city: "Pune" },
  skills: ["JavaScript", "MongoDB"]
})

db.students.findOne({ "address.city": "Pune" }, { name: 1, skills: 1, _id: 0 })
```

## Code Example

```javascript
use schoolDB

db.createCollection("students", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "email", "address"],
      properties: {
        name: { bsonType: "string" },
        email: { bsonType: "string" },
        age: { bsonType: "int", minimum: 0 },
        skills: { bsonType: "array" },
        address: {
          bsonType: "object",
          required: ["city"],
          properties: {
            city: { bsonType: "string" }
          }
        }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
})

db.students.insertOne({
  studentId: "STU2001",
  name: "Ravi Kumar",
  email: "ravi@example.com",
  age: 21,
  feePaid: 18500.50,
  active: true,
  enrolledOn: new Date("2026-01-10"),
  address: {
    city: "Pune",
    pincode: "411001"
  },
  skills: ["JavaScript", "MongoDB"],
  avatar: new BinData(0, "UmF2aQ=="),
  updatedAt: new Timestamp({ t: 1768000000, i: 1 })
})

db.students.findOne({ "address.city": "Pune" }, { name: 1, "address.city": 1, skills: 1, _id: 0 })

db.students.find({ skills: "MongoDB" }, { name: 1, email: 1, _id: 0 })
```

## Code Explanation

The command use schoolDB selects the working database. If it does not exist, MongoDB creates it when data is first written.

The db.createCollection call creates the students collection with validation rules. The validator option uses $jsonSchema to describe what a valid student document should look like.

The required array lists the fields that must be present. In this example, every inserted student must have name, email, and address. If a field is missing, MongoDB rejects the write because validationAction is set to error.

The properties section defines expected BSON types. name and email must be strings, age must be an integer with a minimum of zero, skills must be an array, and address must be an object with a city string.

validationLevel set to strict means the rules apply to inserts and updates. This is useful when the application must keep clean and consistent student records.

The insertOne document shows many BSON data types in one place. It has strings, an int, a double, a boolean, a date, an embedded document, an array, binary data, and a timestamp. Because \_id is not supplied, MongoDB generates an ObjectId automatically.

The embedded address object keeps city and pincode together with the student. The skills array stores several values in one field. These structures reduce the need for separate tables and many joins.

The findOne query uses dot notation with "address.city": "Pune". This tells MongoDB to look inside the embedded address document. The projection returns only name, address.city, and skills, and \_id: 0 hides the identifier.

The final find query uses skills: "MongoDB" to match documents whose skills array contains that value. This shows how BSON arrays can be queried directly and how documents, collections, validation, and dot notation work together.

## Video

[Watch Documents, Collections & BSON in Hindi](https://youtu.be/uCKRz_4vZoI?si=HpdvYeu8OR_NhTff)

## Notes

[Download Lesson 2 Notes PDF](https://learnspace-kappa.vercel.app/notes/MONGO-L2.pdf)
