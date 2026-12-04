import { runSampleWorkflow } from "../src/server/sample-workflow";
import { db } from "../src/server/db";

runSampleWorkflow()
  .then((result) => {
    console.log("Sample workflow complete");
    console.table(result);
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
