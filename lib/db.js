const { MongoClient } = require('mongodb');

// Reuse the connection between requests (important on Vercel)
let promise;
module.exports = async function getDb() {
  if (!promise) promise = new MongoClient(process.env.MONGODB_URI).connect();
  const client = await promise;
  return client.db('resort');
};
