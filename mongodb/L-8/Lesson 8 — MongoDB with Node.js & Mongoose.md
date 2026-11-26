# Lesson 8 — MongoDB with Node.js & Mongoose

## Topic

MongoDB with Node.js & Mongoose

## Definition

MongoDB with Node.js is the practice of connecting a Node.js application to MongoDB so it can create, read, update, and delete documents. The official MongoDB Node.js driver is the package named mongodb. It provides the low-level methods that send commands to the database and return results as JavaScript promises. Because Node.js supports async await, driver code can be written in a clear, readable style.

Mongoose is an Object Data Modeling library, usually called an ODM, that is built on top of the driver. It adds a schema, validation, models, middleware, and useful query helpers. Developers use the driver when they want direct control over every operation. They use Mongoose when they want clear data rules and faster application development.

A connection URI tells the application where MongoDB is running. It can include a host, port, database name, username, password, and options. The same URI should be stored in an environment variable so that secrets are not written inside source code and the same program can run in different environments. Good database code also handles errors, closes connections, converts identifiers correctly, and chooses sensible queries. For example, a lean query returns plain JavaScript objects, while populate can replace an id with a referenced document. These small decisions make an application reliable, secure, and easy to maintain.

## Detailed Meaning

The official MongoDB Node.js driver is the package named mongodb. It is maintained by MongoDB and is the standard way for a Node.js program to communicate with a MongoDB deployment. You install it with npm install mongodb. The driver gives you MongoClient, collections, cursors, and methods for every database command. It does not force a data structure on your documents, so it is flexible and close to the database.

A connection URI describes how to reach the database. A local URI usually looks like mongodb://127.0.0.1:27017/school. An Atlas URI often uses the mongodb+srv:// format, for example mongodb+srv://user:password@cluster.example.mongodb.net/school?retryWrites=true&w=majority. The part after the last slash is the default database. Options after the question mark control behavior such as retryable writes and write concern. The URI should be kept in an environment variable such as MONGODB_URI so credentials stay out of the code.

MongoClient is the main object created from the driver. You call new MongoClient(uri), then await client.connect(). When work is finished, await client.close() releases the connection. Inside one client you select a database with client.db("school") and a collection with db.collection("users"). You do not need to open a new client for every request. One client keeps a pool of connections that many parts of the application can share.

Async await makes driver code easy to follow. Methods such as insertOne, insertMany, findOne, updateOne, updateMany, deleteOne, and deleteMany return promises, so you write await before them. A find operation returns a cursor, and await collection.find(query).toArray() turns the cursor into an array. Because await pauses only that function and not the whole server, Node.js can keep serving other requests while the database works.

ObjectId is the default value of the _id field. You can create a fresh one with new ObjectId(), or convert a 24 character hex string with ObjectId.createFromHexString(). To convert an ObjectId to a string, call toString(). When a route parameter or form value contains an id string, you must convert it before querying _id, because MongoDB does not treat a string and an ObjectId as the same value. Invalid strings cause a CastError in Mongoose or a driver error.

An ODM is useful when your application needs rules for its data. Mongoose is installed with npm install mongoose, and it connects with await mongoose.connect(uri). The driver is better for direct commands, administrative scripts, and maximum control. Mongoose is better for business data such as users, courses, and enrollments, where you want required fields, types, defaults, validation, and reusable queries. Many real projects use Mongoose for the application and the driver for special database tasks.

A schema is a blueprint for documents. You create one with new Schema({ name: String, age: Number }) or by using typed field definitions such as { type: String, required: true }. Model compilation turns that schema into a model with model("User", userSchema). The model is the object you use to query and create data. A document is one instance of that model. It can call methods such as save(), and it knows about its schema rules. A plain object returned by a query does not have those model methods.

Built-in validation checks a document before it is saved. The required rule stops a missing value. The min and max rules limit numbers. The enum rule allows only values from a fixed list. The match rule tests a string against a regular expression. The minlength rule requires a minimum number of characters. Default values fill in a field when it is not supplied, and the timestamps option automatically adds createdAt and updatedAt. Common schema types include String, Number, Boolean, Date, ObjectId, Array, and Map.

Mongoose middleware hooks run extra logic around document operations. A pre save hook runs before saving and is useful for formatting, hashing, or cleaning values. A post save hook runs after saving and can log an event or update a cache. Virtuals are computed properties that appear on a document but are not stored in MongoDB. For example, a fullName virtual can combine firstName and lastName without adding another database field.

Populate replaces an ObjectId reference with the actual document from another collection. If a user document stores a course id and the path is declared with ref: "Course", then User.findById(id).populate("course") returns the course details. The select method chooses which fields come back, such as select("name email") or select("-password"). The sort method orders results, while skip and limit support pagination. For example, skip(20).limit(10) returns the third page when each page has ten items.

The lean method returns plain JavaScript objects instead of full Mongoose documents. This is faster and uses less memory when you only need to display data. It is a good choice for API list endpoints, but you cannot call document methods on the result. Error handling is still required with every query. You should catch validation errors, cast errors from bad ids, duplicate key errors with code 11000, and connection errors. A finally block should close the connection so a failed script does not leave it open.

Together, the driver and Mongoose cover most Node.js database needs. The driver gives direct access to collections, commands, and ObjectId conversion. Mongoose gives schemas, validation, middleware, virtuals, populate, lean reads, and a clean model API. When you store the URI in an environment variable, handle promise rejections, and close the client correctly, your database code becomes predictable in development and in production.

## Example

A validated User schema saves a student and then populates the Course document that the user references:

```javascript
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, minlength: 3 },
    email: {
      type: String,
      required: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    age: { type: Number, min: 5, max: 100 },
    role: { type: String, enum: ["student", "teacher"], default: "student" },
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course" },
  },
  { timestamps: true },
);

const courseSchema = new mongoose.Schema({ title: String }, { timestamps: true });

const User = mongoose.model("User", userSchema);
const Course = mongoose.model("Course", courseSchema);

await mongoose.connect(process.env.MONGODB_URI);

const course = await Course.create({ title: "MongoDB Basics" });
await User.create({ name: "Aisha", email: "aisha@example.com", course: course._id });

const user = await User.findOne({ email: "aisha@example.com" }).populate("course");
console.log(user.course.title);

await mongoose.disconnect();
```

## Code Example

```javascript
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("MONGODB_URI is not set");
}

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, minlength: 3 },
    email: {
      type: String,
      required: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    age: { type: Number, min: 5, max: 100 },
    role: { type: String, enum: ["student", "teacher"], default: "student" },
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course" },
  },
  { timestamps: true },
);

const courseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    level: { type: String, enum: ["beginner", "advanced"], default: "beginner" },
  },
  { timestamps: true },
);

userSchema.virtual("displayName").get(function () {
  return `${this.name} (${this.role})`;
});

userSchema.pre("save", function (next) {
  this.email = this.email.toLowerCase();
  next();
});

userSchema.post("save", function (doc) {
  console.log(`Saved user ${doc.name}`);
});

const User = mongoose.model("User", userSchema);
const Course = mongoose.model("Course", courseSchema);

async function main() {
  await mongoose.connect(uri);

  const course = await Course.create({ title: "MongoDB with Node.js" });

  await User.create({
    name: "Aisha",
    email: "AISHA@example.com",
    age: 24,
    course: course._id,
  });

  const user = await User.findOne({ role: "student" })
    .select("name email role course")
    .populate({ path: "course", select: "title level" })
    .lean();

  console.log("Populated user:", user);
  console.log("Virtual on a document:", User.hydrate(user).displayName);

  const page = await User.find({ role: "student" })
    .sort({ createdAt: -1 })
    .skip(0)
    .limit(10)
    .lean();

  console.log("First page:", page);
}

main()
  .catch((error) => {
    console.error("Database operation failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
```

## Code Explanation

The script starts by importing mongoose and reading MONGODB_URI from the environment. If the variable is missing, it throws an error immediately. This is safer than hiding a connection problem behind a confusing driver message later.

The userSchema defines the rules for user documents. The name is required and needs at least three characters. The email is required and must match a simple email pattern. The age is a number between 5 and 100. The role accepts only student or teacher and defaults to student. The course field stores an ObjectId that refers to the Course model.

The timestamps option asks Mongoose to manage createdAt and updatedAt automatically. The courseSchema has its own title and level fields with a default. Calling model compiles each schema into a model. The User and Course models are then used for all queries and document creation.

The displayName virtual combines the name and role when read from a document. It is not stored in MongoDB. The pre save hook lowers the email before writing it, and the post save hook logs the saved name. Using function expressions instead of arrow functions is important because the hooks need access to the document through this.

Inside main, mongoose.connect opens the connection. Course.create stores a new course. User.create stores a user whose course field contains the new course id. Because the document passes validation, Mongoose saves it with the default role and timestamp fields.

The findOne query uses select to keep only useful fields, populate to replace the course id with course details, and lean to return a plain object. The virtual does not appear on a lean object, so User.hydrate turns the plain result back into a document for demonstration. The next query uses sort to show newest users first, skip to move past earlier results, and limit to return at most ten users.

The final catch block prints a short error and sets the process exit code. The finally block always disconnects Mongoose, whether the work succeeded or failed. This pattern shows how async await, validation, references, lean queries, and careful error handling fit together in one runnable script.

## Video

[Watch MongoDB with Node.js & Mongoose in Hindi](https://youtu.be/xrglM8U0Zv8?si=zBthxh2ib4h1Iqr-)

## Notes

[Download Lesson 8 Notes PDF](https://learnspace-kappa.vercel.app/notes/MONGO-L8.pdf)
