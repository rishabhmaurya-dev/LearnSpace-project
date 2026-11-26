# Lesson 4 — Query Operators, Update & Delete

## Topic

Query Operators, Update & Delete

## Definition

Query operators are special keys that start with a dollar sign. They are used inside a filter to describe a condition, such as a value being greater than a number or a field being missing. MongoDB checks each document against the filter and returns the documents that match.

Update operators change only selected fields of a matching document. The rest of the document stays exactly as it was. This is different from replacing a document, where the old content is swapped for a new one.

Delete operations remove documents that match a filter. deleteOne removes a single matching document, while deleteMany removes every matching document. An empty filter is dangerous because it matches every document in the collection.

## Detailed Meaning

Comparison operators let you describe ranges and sets instead of exact matches. $eq matches an exact value, $ne matches values that are different, $gt matches greater values, $gte matches greater or equal values, $lt matches smaller values, and $lte matches smaller or equal values. $in matches a value that appears in a list, and $nin matches a value that does not appear in that list.

Logical operators combine several conditions. $and requires every listed condition to be true. $or requires at least one condition to be true. $nor requires none of the conditions to be true. $not reverses the result of an operator condition, so it is useful when you want everything except a certain pattern or range.

Element operators look at the shape of a document. $exists checks whether a field is present, using true or false. $type checks the BSON type of a field, for example string, number, or object. These operators are helpful when documents in a collection do not all have the same fields.

Array operators work with fields that hold arrays. $all checks that every value in a list is present in the array. $size checks that the array has an exact number of elements. $elemMatch checks that a single array element satisfies several conditions at the same time, which is different from matching different elements separately.

Evaluation operators perform tests on values. $regex matches strings using a pattern, so you can search names or codes without knowing the full text. $mod matches numbers based on the remainder after division. $expr lets you use aggregation expressions inside a normal query filter, which is useful for comparing two fields in the same document.

Projection controls which fields are returned by find. You list the fields you want with a value of 1, or the fields you want to hide with a value of 0. Operators can be used in projection too, for example $elemMatch can return only the first array element that matches a condition. The \_id field is returned by default unless you exclude it.

updateOne changes the first document that matches a filter, and updateMany changes every matching document. Both use update operators to describe the change. $set changes a field value, $unset removes a field, $inc increases a number, and $mul multiplies a number by a value. replaceOne is different because it replaces the whole matching document except the \_id field, so any field you forget is lost.

More update operators help with limits and renaming. $min updates a field only when the new value is smaller, and $max updates it only when the new value is larger. $rename changes the name of a field, $push adds an element to an array, $pull removes matching elements from an array, $addToSet adds an element only when it is not already there, and $pop removes the first or last element.

The upsert option is useful when you are not sure whether a document exists. If a document matches the filter, MongoDB updates it. If no document matches, MongoDB inserts a new document using the filter fields and the update operators. This avoids a separate find followed by an insert.

arrayFilters gives you control over which array elements are updated. You write a condition for an array element and then use a placeholder such as $[tag] in the update path. Only the elements that satisfy the condition are changed, so you do not have to rewrite the whole array in application code.

findOneAndUpdate updates a document and returns it in one operation. The returnDocument option decides which version you get back. With before you receive the original document, and with after you receive the updated document. A single document update is atomic, which means all the changes in that update apply together or none of them apply.

Deletes should always use a careful filter. deleteOne removes one matching document and deleteMany removes all matching documents. Calling deleteMany with an empty filter removes every document in the collection. drop is different because it removes the whole collection including its indexes, while delete operations remove only documents and keep the collection.

## Example

A products collection is queried with filters and then updated for stock, price and tags before old items are removed:

```javascript
use store

db.products.find({ price: { $gte: 100, $lt: 500 } })

db.products.updateOne({ sku: "LAPTOP-01" }, { $inc: { stock: -1 }, $set: { updatedAt: new Date() } })

db.products.updateMany({ category: "Audio", stock: { $lt: 5 } }, { $addToSet: { tags: "low-stock" } })

db.products.deleteOne({ sku: "OLD-HEADPHONE" })
```

## Code Example

```javascript
use store

db.products.drop()

db.products.insertMany([
  { sku: "LAPTOP-01", name: "Laptop Pro", category: "Computers", price: 1200, stock: 8, tags: ["sale", "popular"], specs: { ram: 16 } },
  { sku: "MOUSE-02", name: "Wireless Mouse", category: "Accessories", price: 45, stock: 3, tags: ["sale"], specs: { ram: 0 } },
  { sku: "HEAD-03", name: "Studio Headphones", category: "Audio", price: 250, stock: 12, tags: ["premium"], specs: { ram: 0 } },
  { sku: "CABLE-04", name: "USB Cable", category: "Accessories", price: 12, stock: 0, tags: ["clearance"], specs: { ram: 0 } },
  { sku: "OLD-05", name: "Old Keyboard", category: "Accessories", price: 20, stock: 2, tags: ["clearance"], specs: { ram: 0 }, archived: true }
])

const midRange = db.products.find({
  price: { $gte: 40, $lte: 300 },
  $or: [{ category: "Audio" }, { category: "Accessories" }]
}).toArray()

const popular = db.products.find({
  $and: [
    { tags: { $all: ["sale", "popular"] } },
    { "specs.ram": { $exists: true, $gte: 8 } }
  ]
}, { name: 1, price: 1, _id: 0 }).toArray()

const namedLikeHead = db.products.find({ name: { $regex: /head/i } }).toArray()

db.products.updateOne(
  { sku: "LAPTOP-01" },
  { $inc: { stock: -1 }, $mul: { price: 0.9 }, $set: { updatedAt: new Date() } }
)

db.products.updateMany(
  { category: "Accessories", stock: { $lt: 5 } },
  { $addToSet: { tags: "low-stock" }, $max: { stock: 0 } }
)

db.products.updateOne(
  { sku: "OLD-05" },
  { $rename: { price: "lastPrice" }, $unset: { stock: "" } }
)

db.products.updateOne(
  { sku: "MOUSE-02" },
  { $set: { "tags.$[tag]": "featured" } },
  { arrayFilters: [{ tag: "sale" }] }
)

db.products.updateOne(
  { sku: "NEW-06" },
  { $set: { name: "New Notebook", category: "Computers", price: 80, stock: 4, tags: ["new"] } },
  { upsert: true }
)

const updated = db.products.findOneAndUpdate(
  { sku: "HEAD-03" },
  { $push: { tags: "bestseller" } },
  { returnDocument: "after" }
)

db.products.deleteOne({ sku: "CABLE-04" })

db.products.deleteMany({ archived: true, category: "Accessories" })

print(midRange.length)
print(popular.length)
print(namedLikeHead.length)
print(updated)
```

## Code Explanation

The script uses a store database with a products collection. drop removes any old version of the collection so the script can be run again with the same starting data.

insertMany adds five products with different prices, categories, stock values, tags and nested specs. These differences make the later filters useful because some conditions match only one document while others match several.

The midRange query uses $gte and $lte to find prices between 40 and 300. The $or operator then keeps only products in the Audio or Accessories category. This shows how comparison and logical operators work together in one filter.

The popular query uses $and with two conditions. $all requires the tags array to contain both sale and popular, and $exists with $gte checks that specs.ram is present and at least 8. The projection returns only name and price, and \_id is excluded.

The namedLikeHead query uses $regex with the i option so the search is case insensitive. It finds products whose name contains the word head without typing the full name.

The first updateOne reduces stock by one with $inc, multiplies the price by 0.9 with $mul, and adds an updatedAt date with $set. Only these fields change, which is the main advantage of update operators over replacing a document.

The updateMany call targets low stock accessories. $addToSet adds the low-stock tag only if it is not already present, and $max keeps stock from going below zero. Because it is updateMany, every matching document is changed in one operation.

The next updateOne shows $rename turning price into lastPrice and $unset removing stock from the old keyboard. The following updateOne uses arrayFilters so only the sale tag inside the tags array is renamed to featured.

The upsert call looks for NEW-06. Since that document does not exist, MongoDB inserts a new product automatically. findOneAndUpdate then adds a tag to HEAD-03 and returns the updated document because returnDocument is set to after.

The last two operations remove documents carefully. deleteOne removes only the USB cable, and deleteMany removes documents that are both archived and in Accessories. The final print statements show the result counts and the updated document.

## Video

[Watch Query Operators, Update & Delete in Hindi](https://youtu.be/bYgbqchjtgI?si=Byg1YRhbayncdfHY)

## Notes

[Download Lesson 4 Notes PDF](https://learnspace-kappa.vercel.app/notes/mongo-l4.pdf)
