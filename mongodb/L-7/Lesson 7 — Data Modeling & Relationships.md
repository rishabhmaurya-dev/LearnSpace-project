# Lesson 7 — Data Modeling & Relationships

## Topic

Data Modeling & Relationships

## Definition

Data modeling is the process of deciding how documents are shaped and how related data is connected in MongoDB. A good model makes the most common queries simple and fast. It also keeps updates safe and prevents documents from growing without limit.

Embedding means putting related data inside one document. Referencing means storing an identifier that points to another document. The right choice depends on how the data is read and updated.

MongoDB is flexible, but that flexibility does not remove the need for design. You still need to think about one-to-one, one-to-many and many-to-many relationships before writing application code.

## Detailed Meaning

Schema design is important because it decides how work is divided between the database and the application. A well designed model can return a full page of data with one query. A poor model may need many round trips, heavy joins or repeated updates.

Design for query patterns first. List the questions the application asks most often, such as showing a post with its comments or listing products in a category. Then place data together that is usually read together.

Embedding keeps related data in a single document. It is fast to read because no second lookup is needed, and an update to the whole document is atomic. Referencing keeps data in separate documents and links them with ids, which is better when the related data is large or shared.

A one-to-one relationship connects one document to exactly one other document. If the related data is small and always read with the parent, embedding is usually best. User settings are a common example because they are small and belong to a single user.

A one-to-many relationship connects one parent to many children. If the number of children is small and bounded, embedding an array is simple and efficient. Blog comments are a common example because a post usually has a manageable number of comments that are read with the post.

When the number of children can grow without limit, referencing is safer. Every MongoDB document has a maximum size of 16 MB, and an unbounded array of comments or events can eventually reach that limit. Large arrays also make updates heavier because the document may need to be rewritten as it grows.

Many-to-many relationships are common in real systems. Products can belong to many categories, and categories can contain many products. This is usually modeled with arrays of references on both sides, or with a separate link document when the relationship itself needs extra data such as a position or a date.

Denormalization means copying the same data into more than one document. It avoids extra lookups when a page needs a small piece of related data, such as an author name beside a post. Normalization keeps one copy of each fact and avoids contradictions, but it needs more joins. The trade-off is speed and simplicity versus consistency and storage.

A single document update in MongoDB is atomic. If you change a post and its embedded comments in one updateOne call, either all changes are applied or none are. This is a strong reason to embed data that must always change together.

The extended reference pattern is a middle ground. You keep a normal reference to the source document, and you also copy a few frequently used fields next to it. A post can store authorId and authorName, so most screens do not need a join, while the full author document is still available when needed.

A manual reference is a plain field that stores another document id. DBRef is a more formal format that stores the collection name and the id together. Most applications prefer manual references because they are simpler and work naturally with $lookup. $lookup performs a join from another collection and can use a pipeline to filter the joined data.

Tree structures can be modeled with parent-child references, where each node stores its parent id. Materialized paths store a string such as mongodb,modeling, so descendants can be found with a prefix match. Ancestor arrays store the list of parents above a node, which makes ancestor queries simple. Schema validation can enforce required fields and BSON types so the model stays consistent. Real examples include blog posts with embedded comments and referenced authors, users with embedded settings, and products with references to categories.

## Example

A blog model keeps comments inside each post, references the author as a separate user document, and uses $lookup to join the author:

```javascript
use blog

db.posts.insertOne({
  _id: 1,
  title: "Learning MongoDB",
  authorId: 10,
  body: "A short introduction to documents.",
  comments: [
    { user: "Asha", text: "Great post", createdAt: new Date() },
    { user: "Ravi", text: "Thanks", createdAt: new Date() }
  ]
})

db.users.insertOne({ _id: 10, name: "Meera", role: "author" })

db.posts.aggregate([
  {
    $lookup: {
      from: "users",
      localField: "authorId",
      foreignField: "_id",
      as: "author"
    }
  },
  { $unwind: "$author" },
  { $project: { title: 1, body: 1, authorName: "$author.name", comments: 1, _id: 0 } }
])
```

## Code Example

```javascript
use blog

db.posts.drop()
db.users.drop()
db.products.drop()

db.users.insertMany([
  { _id: 10, name: "Meera", email: "meera@example.com", role: "author" },
  { _id: 11, name: "Asha", email: "asha@example.com", role: "reader" },
  { _id: 12, name: "Ravi", email: "ravi@example.com", role: "reader" }
])

db.posts.insertMany([
  {
    _id: 1,
    title: "Learning MongoDB",
    authorId: 10,
    authorName: "Meera",
    body: "Documents make modeling flexible.",
    tags: ["mongodb", "beginners"],
    comments: [
      { id: 101, userId: 11, text: "Very clear", createdAt: new Date() },
      { id: 102, userId: 12, text: "Helpful example", createdAt: new Date() }
    ],
    categoryPath: "mongodb,",
    ancestors: []
  },
  {
    _id: 2,
    title: "Designing Schemas",
    authorId: 10,
    authorName: "Meera",
    body: "Design for the queries you run.",
    tags: ["mongodb", "modeling"],
    comments: [],
    categoryPath: "mongodb,modeling,",
    ancestors: ["mongodb"]
  }
])

db.products.insertMany([
  { _id: 100, name: "Notebook", categoryIds: [1, 2], price: 120 },
  { _id: 101, name: "Pen", categoryIds: [2], price: 10 }
])

db.createCollection("postValidation", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["title", "authorId"],
      properties: {
        title: { bsonType: "string" },
        authorId: { bsonType: "number" },
        comments: { bsonType: "array" }
      }
    }
  }
})

db.postValidation.insertOne({ title: "Validated Post", authorId: 10, comments: [] })

const postsWithAuthors = db.posts.aggregate([
  {
    $lookup: {
      from: "users",
      localField: "authorId",
      foreignField: "_id",
      as: "author"
    }
  },
  { $unwind: "$author" },
  {
    $project: {
      title: 1,
      authorName: "$author.name",
      commentCount: { $size: "$comments" },
      _id: 0
    }
  }
]).toArray()

db.posts.updateOne(
  { _id: 1 },
  { $push: { comments: { id: 103, userId: 12, text: "One more note", createdAt: new Date() } } }
)

const updatedPost = db.posts.findOne({ _id: 1 })

print(postsWithAuthors)
print(updatedPost.comments.length)
```

## Code Explanation

The script uses a blog database. The drop calls at the start remove old collections so the model can be created again from a clean state.

The users collection stores author and reader documents separately. The posts reference users with authorId, and they also copy authorName into the post. This is the extended reference pattern because a common field is available without a join.

Each post embeds its comments as an array. This works well here because comments are read with the post and the array is expected to stay small. A busy post with thousands of comments would be a better candidate for a separate comments collection.

The products collection shows a many-to-many relationship. Each product stores an array of categoryIds, so one product can belong to several categories and one category can be shared by many products.

The categoryPath and ancestors fields show two tree patterns. categoryPath is a materialized path that can be matched with a prefix query, while ancestors lists the nodes above the current node. Both make tree queries easier than walking parent links one by one.

createCollection with a validator adds schema rules to postValidation. The rule requires title and authorId, and it checks their BSON types. This keeps the model consistent even though MongoDB does not force a fixed schema by default.

The insert into postValidation shows a valid document. In a real application, an invalid document would be rejected by the validator instead of being stored silently.

The aggregation joins posts to users with $lookup using authorId and _id. $unwind converts the author array into one object, and $project returns the title, the author name from the joined document and a comment count from the embedded array.

The updateOne call pushes a new comment into the embedded comments array. Because the post and its comments live in the same document, this change is atomic. The final findOne and print statements show the joined results and the new comment count.

## Video

[Watch Data Modeling & Relationships in Hindi](https://youtu.be/g1uL2byQTzo?si=lR51US3cYnYg7lLQ)

## Notes

[Download Lesson 7 Notes PDF](https://learnspace-kappa.vercel.app/notes/MONGO-L7.pdf)
