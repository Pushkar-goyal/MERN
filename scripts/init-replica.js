import mongoose from "mongoose";

const port = Number(process.argv[2] || 27017);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw new Error("Enter a local MongoDB port between 1024 and 65535.");
const host = "127.0.0.1:" + port;
const client = new mongoose.mongo.MongoClient(
  "mongodb://" + host + "/?directConnection=true",
  { serverSelectionTimeoutMS: 5000 },
);
try {
  try {
    await client
      .db("admin")
      .command({
        replSetInitiate: { _id: "campusconnect", members: [{ _id: 0, host }] },
      });
  } catch (error) {
    if (error.codeName !== "AlreadyInitialized") throw error;
  }
  for (let attempt = 0; attempt < 30; attempt++) {
    const { isWritablePrimary, setName } = await client
      .db("admin")
      .command({ hello: 1 });
    if (isWritablePrimary && setName === "campusconnect") {
      console.log("CampusConnect replica set is ready on " + host);
      process.exitCode = 0;
      break;
    }
    process.exitCode = 1;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
} finally {
  await client.close();
}
