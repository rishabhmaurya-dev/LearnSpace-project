# Lesson 5 — Aggregation Framework

## Topic

Aggregation Framework

## Definition

Aggregation is the process of reading many documents and producing a computed result. Instead of returning documents exactly as they are stored, MongoDB can group them, calculate totals, reshape fields and join data from other collections. It is used for reports, dashboards and any question that needs a summary.

A pipeline is a list of stages. Each stage takes the documents it receives, transforms them and passes the result to the next stage. The order of stages matters because a stage can only work with the fields it receives from the stage before it.

An expression is a small calculation used inside a stage. Expressions can add numbers, join strings or choose between values. Stages control which documents continue through the pipeline, while expressions decide what values are produced.

## Detailed Meaning

Aggregation is useful when a simple find is not enough. find returns matching documents in their stored shape, but aggregation can count orders, add up revenue, build new fields and combine data from several collections into one result.

A pipeline is an array of stage objects. MongoDB takes the documents from the collection and passes them into the first stage. The output of one stage becomes the input of the next stage, so the pipeline behaves like a step by step assembly line for data.

A stage controls the flow of the pipeline, such as filtering, grouping or sorting. An expression is a calculation inside a stage, such as multiplying price by quantity or choosing between two values with $cond. Stages decide which documents continue, while expressions decide what values are produced.

$match filters documents using the same query syntax as find. Placing $match early is an important optimization because it reduces the number of documents that later stages must handle. A $match placed at the end of a long pipeline can make the whole aggregation much slower.

$group collects documents into groups based on an _id value. The _id can be a field path, a computed expression, or null. When _id is null, every document goes into one group, which is useful for calculating totals across the whole collection.

Accumulators calculate one value for each group. $sum adds numbers, $avg finds the average, $min and $max find the smallest and largest values, $first and $last take values from the first and last document in the group, $push collects values into an array, $addToSet collects unique values, and $count counts documents.

$project reshapes the output. It can keep fields, remove fields, rename fields and build new fields with expressions. $addFields and $set add new fields while keeping all existing fields, so they are convenient when you want to enrich documents instead of changing their whole shape.

$unwind turns an array field into a stream of documents. One input document with three array elements becomes three output documents, each holding one of those elements. It is commonly used before grouping items stored inside an orders array.

$lookup brings documents from another collection into the current pipeline. In its simple form it uses from, localField, foreignField and as. It also supports a pipeline option with let variables, which lets you filter the joined documents before adding them to the result.

$sort orders documents, $limit returns only the first few documents, and $skip skips a number of documents. $count produces a single document with the number of documents that reached that stage. $sortByCount groups by a value and returns the groups sorted by count from highest to lowest.

$facet runs several pipelines at the same time on the same input documents and returns the results as separate arrays in one document. $bucket groups values into ranges defined by boundaries, with a default group for values outside those ranges. Both are useful for building multi part reports inside one aggregation.

$out writes the pipeline result into a collection and replaces that collection. $merge writes into an existing collection and can insert, replace or update documents. Expressions such as $cond, $concat, arithmetic operators and string operators let you compute labels and totals. Compared with find, aggregation takes more planning but is far more powerful for transforming and summarizing data.

## Example

An orders collection is aggregated to find revenue by category while joining customer details from the users collection:

```javascript
use sales

db.orders.aggregate([
  { $unwind: "$items" },
  {
    $lookup: {
      from: "users",
      let: { buyerId: "$userId" },
      pipeline: [
        { $match: { $expr: { $eq: ["$_id", "$$buyerId"] } } },
        { $project: { name: 1, city: 1, _id: 0 } }
      ],
      as: "buyer"
    }
  },
  {
    $group: {
      _id: "$items.category",
      revenue: { $sum: { $multiply: ["$items.price", "$items.qty"] } }
    }
  },
  { $sort: { revenue: -1 } }
])
```

## Code Example

```javascript
use sales

db.orders.drop()
db.users.drop()
db.categoryRevenue.drop()
db.categorySummary.drop()

db.users.insertMany([
  { _id: 1, name: "Asha", city: "Pune" },
  { _id: 2, name: "Ravi", city: "Delhi" },
  { _id: 3, name: "Meera", city: "Pune" }
])

db.orders.insertMany([
  { _id: 1, userId: 1, status: "paid", items: [{ category: "Electronics", price: 500, qty: 1 }, { category: "Books", price: 100, qty: 2 }] },
  { _id: 2, userId: 2, status: "paid", items: [{ category: "Electronics", price: 200, qty: 3 }] },
  { _id: 3, userId: 3, status: "pending", items: [{ category: "Books", price: 150, qty: 1 }] },
  { _id: 4, userId: 1, status: "paid", items: [] }
])

const revenueByCategory = db.orders.aggregate([
  { $match: { status: "paid" } },
  { $unwind: "$items" },
  {
    $lookup: {
      from: "users",
      localField: "userId",
      foreignField: "_id",
      as: "buyer"
    }
  },
  { $unwind: "$buyer" },
  {
    $group: {
      _id: "$items.category",
      revenue: { $sum: { $multiply: ["$items.price", "$items.qty"] } },
      orders: { $sum: 1 },
      buyers: { $addToSet: "$buyer.name" }
    }
  },
  {
    $project: {
      category: "$_id",
      revenue: 1,
      orders: 1,
      buyers: 1,
      _id: 0
    }
  },
  { $sort: { revenue: -1 } }
]).toArray()

const enriched = db.orders.aggregate([
  { $match: { status: "paid" } },
  { $unwind: "$items" },
  {
    $addFields: {
      lineTotal: { $multiply: ["$items.price", "$items.qty"] },
      label: { $concat: ["$items.category", " - ", { $toString: "$items.price" }] },
      sizeBand: { $cond: [{ $gte: ["$items.price", 200] }, "big", "small"] }
    }
  },
  { $count: "paidLines" }
]).toArray()

const facets = db.orders.aggregate([
  { $match: { status: "paid" } },
  {
    $facet: {
      byCategory: [
        { $unwind: "$items" },
        { $sortByCount: "$items.category" }
      ],
      topOrders: [
        { $set: { processed: true } },
        { $sort: { _id: -1 } },
        { $limit: 2 }
      ],
      skipped: [
        { $sort: { _id: 1 } },
        { $skip: 1 },
        { $limit: 2 }
      ]
    }
  }
]).toArray()

db.orders.aggregate([
  { $unwind: "$items" },
  {
    $group: {
      _id: null,
      totalRevenue: { $sum: { $multiply: ["$items.price", "$items.qty"] } },
      minPrice: { $min: "$items.price" },
      maxPrice: { $max: "$items.price" },
      firstCategory: { $first: "$items.category" },
      lastCategory: { $last: "$items.category" },
      allCategories: { $push: "$items.category" }
    }
  },
  { $out: "categorySummary" }
])

db.orders.aggregate([
  { $unwind: "$items" },
  {
    $bucket: {
      groupBy: "$items.price",
      boundaries: [0, 100, 200, 300],
      default: "other",
      output: { count: { $sum: 1 }, categories: { $addToSet: "$items.category" } }
    }
  },
  { $merge: { into: "categoryRevenue", on: "_id", whenMatched: "replace", whenNotMatched: "insert" } }
])

print(revenueByCategory)
print(enriched)
print(facets)
```

## Code Explanation

The script creates a sales database with users and orders. The drop calls at the start make the script repeatable by removing any data left from an earlier run.

The inserted orders contain an items array. Some orders are paid and one is pending, which lets the pipelines show how an early $match changes the result. One paid order has an empty items array so that $unwind can drop it from the stream.

The revenueByCategory pipeline starts with $match on status. This early stage removes the pending order before any expensive work happens. $unwind then turns each item into its own document so revenue can be calculated per item.

$lookup joins each order to the users collection using userId and _id. The joined array is named buyer, and a second $unwind converts it into a single object. Without that second unwind, the group stage would receive an array instead of one buyer document.

The $group stage uses _id set to the item category. $sum with $multiply calculates revenue from price and quantity, a plain $sum with 1 counts order lines, and $addToSet collects unique buyer names. $project then renames _id to category and hides the original _id field before $sort orders the results.

The enriched pipeline shows expressions. $addFields keeps the original documents and adds lineTotal, label and sizeBand. $concat builds a readable label, $toString converts a number to text, and $cond chooses big or small based on price. The final $count stage returns one document with the number of paid item lines.

The facets pipeline runs three independent pipelines in one aggregation. The first uses $unwind and $sortByCount to count categories, the second uses $set, $sort and $limit to take the newest orders, and the third uses $skip and $limit for pagination.

The next pipeline groups with _id null to calculate totals over all paid and pending items. It uses $sum, $min, $max, $first, $last and $push to demonstrate accumulators. $out writes the single result document into the categorySummary collection.

The final pipeline uses $bucket to place item prices into ranges. Prices outside the boundaries go into the default group. $merge then writes those bucket results into categoryRevenue, replacing a matching _id or inserting a new document when needed. The print statements display the three in memory results.

## Video

[Watch Aggregation Framework in Hindi](https://youtu.be/MWmMvudBgFU?si=cIZloxQYLLww6HU2)

## Notes

[Download Lesson 5 Notes PDF](https://learnspace-kappa.vercel.app/notes/MONGO-L5.pdf)
