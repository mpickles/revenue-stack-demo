# Load the raw data into BigQuery (Windows, one time)

You do this once. After that, reloading is one command (step 5).

**1. Install the Google Cloud SDK.**
Download the Windows installer from https://cloud.google.com/sdk/docs/install and run it with the default options. It gives you the `gcloud` and `bq` commands.

**2. Sign in.** Open a new Command Prompt:
```
gcloud auth login
```
A browser opens. Sign in with the Google account that owns the BigQuery sandbox.

**3. Find your project ID.**
In the console, open the project picker. The ID column is what you need. It may be `roadwren-warehouse` or it may have numbers on the end, like `roadwren-warehouse-482113`. Use exactly what it shows.

**4. Set it as your default:**
```
gcloud config set project YOUR-PROJECT-ID
```

**5. Load everything.** From the repo folder:
```
python warehouse/load/load_raw.py
```
It makes the data if you don't have it yet, loads all 12 tables into the `raw` dataset and checks the row count of each one. The last line should be `All 12 tables loaded`.

Sandbox tables are deleted after 60 days. When that happens, run step 5 again.

**If something fails:** the script stops at the first table BigQuery refuses and prints BigQuery's own message. Send me that message.

**Check it in the console:** BigQuery Studio, Explorer panel, your project, `raw`. You should see 12 tables. Click `salesforce__lead`, then Preview.
