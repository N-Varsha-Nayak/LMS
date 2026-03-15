const dotenv = require("dotenv");
const path = require("path");
const app = require("./app");

dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

const port = Number(process.env.PORT || 4000);

app.listen(port, () => {
  console.log(`LMS server running on port ${port}`);
});
