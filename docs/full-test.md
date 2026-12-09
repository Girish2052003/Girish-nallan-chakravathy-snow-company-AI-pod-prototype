# Test the whole Snow system

GitHub runs two checks. **Test the whole Snow system** tests the pods, control room and company tools. It also checks the public circuit model and reads two official volcano notice feeds. **Check Snow’s live manual and prices** opens the two public Snow pages and tests what they show today. Each has its own green or red result. You can start either one from a web browser on Windows, Mac or Linux. You need a GitHub account to start runs and download their files.

## 1. Start a fresh run

1. Open the repository on GitHub and sign in. If you have write access, stay on the main repository.
2. If you have read access, click **Fork**, then **Create fork**. This gives you a copy under your account. If you already have a copy, use **Sync fork** and **Update branch** first so your copy has the latest changes.
3. In the copy you want to test, open **Actions**. If GitHub asks whether to enable workflows in your fork, enable them.
4. In the left menu, choose **Test the whole Snow system**. Click **Run workflow**, choose **main**, then click the green **Run workflow** button. Refresh the list and open your new run. Its page has a run number and a commit ID. A commit ID names the exact copy of the code under test.
5. Wait for **Read the test result**. This is the last job for the product. Its summary links to **Check Snow’s live manual and prices**. Open the website run for the same change to read its own result. To start both yourself, repeat step 4 with the second workflow on the same branch. Both start automatically when a pull request targets `main` and after changes reach `main`.

A green result means every group below passed in this run. A running circle means work is still in progress. A red result means at least one group failed. Open that group, then click the first failed step to read the reason. **Re-run jobs → Re-run failed jobs** repeats the failed group for the same commit. A later source change needs a new review. [GitHub's instructions for starting a run](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)

## 2. Read what each group proves

| Group on the run page | What it tests | Why it matters |
| --- | --- | --- |
| Software, browser screens and one-node stop | Runs the software and browser checks. These include the saved manual, meter settings and all 336 saved price choices. A second job runs on a small Kubernetes cluster, a set of programs managed as one system. | You can follow one XS pod, the NOC (control centre), then a 40 ft pod from startup through faults and recovery. You can also see whether an old worker keeps its job until it releases it. |
| Three-node outage and job handover | Stops the node running the XS while the NOC and 40 ft nodes stay up. Checks the saved messages and job owner when the XS returns. | Two pods must never run the same job after a link goes quiet. The three nodes share one physical test machine. |
| Network separation, outage and recovery | Sends real test traffic over a private device network and an encrypted tunnel. Cuts the device link and tries each of the two wide-area links. | A dead sensor link must show missing data. Losing a link must not open the path from a customer network to a device. |
| Published pod model and instruments | Runs the reviewed version of Snow's public circuit model in a browser. Compares its readings for both kinds of pod with saved and independently calculated values. | You can see when the published model changes or disagrees with a rule in the manual. |
| Eight specialist test groups | Checks the fleet, job ownership, heat, hazards, model training, access rules, screens and test evidence. | Each part has its own result, so you can find which one needs attention. |
| Company, customer and investor paths | Runs the company service, local work, restart cases and both browser views, also using Node 22. | This covers the farm and customer side as well as pod control. |
| Read today’s official volcanic notices | Reads the ground and aviation notice feeds from the Icelandic Meteorological Office (IMO). Saves the status and record count for each feed. | You can check whether the service obtained a current response from each feed. A successful read alone says nothing about whether a particular farm is safe. |

**Read the test result** lists the groups above and the number of software commands that actually passed. The software run checks all 172 rows in the requirement list. That result covers the product run. To see whether today’s manual and prices match, open the separate website run. A requirement row can cover several checks or record a physical limit. The [full list](snow-v64-requirement-index.md) shows which is which.

## 3. Open the files from **your** run

On the run page, scroll to **Artifacts**. An artifact is a ZIP file saved by a test. Click its name, save it and unzip it. The numbers at the end of the name identify the run and attempt. Start with the first file below. Each download lasts up to 30 days under the workflow settings. [GitHub's instructions for downloading these files](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts)

| ZIP name starts with | Open this file inside | What to look for |
| --- | --- | --- |
| `snow-v62-regressions-` | **`v64/report.html`** | Open in a browser. This report came from the protected pod run you just started. Look for its nine requirements, timelines, protection states, meter readings and job handover. `v64/report.json` holds the same run's data. |
| Same software ZIP | `verification/manifest.json`, `v64/manifest.json` and `v64/coverage.json` | Each manifest lists its commands and log files. The coverage file links each requirement to its passing tests and log fingerprints. A fingerprint changes if someone edits the file. |
| `snow-v62-cluster-` | `ci-result.json` and `acceptance/result.json` | The one-node test ran, stored state and checked what happened when a service restarted. |
| `snow-v64-node-loss-` | `ci-result.json`, `acceptance/nodes-during-loss.json` and `acceptance/result.json` | The XS went quiet, the other nodes stayed up and the 40 ft pod waited for release before receiving the job. |
| `snow-network-` | `run.log` | Read the link and device checks, then find `RESULT=PASSED` at the end. |
| `snow-volcanic-notices-` | `volcanoes.json` | Results from both official feeds. If the first read fails, the job keeps it and tries once more after 30 seconds. |
| `snow-live-pages-` (in the separate website run) | `manual.log` and `prices.log`. A completed price reading also saves `prices.json`. | Read each log for the address, result and reason for any failure. A changed set of prices may have a file and still fail. |

Some failed jobs stop before they can write all their files. Read the job log in that case. The model, company and specialist results are also in the job logs on the run page.

## 4. Run the software checks on your own Linux machine

Use the GitHub route above for the full check, including the two cluster jobs and isolated Linux network. These steps reproduce the software, browser, dashboard and protected pod checks locally. Use Ubuntu 24.04 or a similar Linux system and Bash. On Windows you can use Ubuntu under WSL. Start with a clean clone and work from its top folder. You need Git, Node 24 with npm, OpenSSL, Python 3.12 with `venv`, and Internet access for the first install. The browser installer may ask for permission to install Linux packages.

```bash
node --version
npm --version
openssl version
python3 --version
git status --porcelain
```

The last command should print nothing. Use a new clone if you want to keep edits in your own copy. Create a test folder outside the repo, then install the test tools. Run the following in the same terminal.

```bash
test_dir="$(mktemp -d)"
export PLAYWRIGHT_BROWSERS_PATH="$test_dir/browsers"
npm install --prefix "$test_dir/js" --ignore-scripts --no-audit --no-fund --save-exact playwright@1.58.0
export NODE_PATH="$test_dir/js/node_modules"
"$test_dir/js/node_modules/.bin/playwright" install --with-deps chromium

python3 -m venv "$test_dir/python"
"$test_dir/python/bin/python" -m pip install playwright==1.58.0
"$test_dir/python/bin/python" -m playwright install chromium
export PATH="$test_dir/python/bin:$PATH"
npm ci --ignore-scripts --no-audit --no-fund --prefix deploy/snow-v64-protocol
```

Run both checks in order. The second uses the first one's saved results and checks that the code has stayed the same.

```bash
node scripts/verify-snow-v62.js "$test_dir/baseline" &&
node scripts/verify-snow-v64.js "$test_dir/current" "$test_dir/baseline/manifest.json"
```

A successful run ends with the number of earlier and current commands that passed and `172 mapped requirements`. Open the report in your browser. The following prints its path.

```bash
printf '%s\n' "$test_dir/current/report.html"
```

To repeat, use a fresh output folder. The tools keep existing results so that one run cannot overwrite another. If a browser or tool is missing, fix the error printed in the log and start fresh. The [engineering guide](snow-v64-acceptance.md) explains what you should see for each of Tim's requests. The [README](../README.md) shows how to open the live fleet and try the controls yourself.

## 5. Check Snow’s live manual and prices on your own computer

In **Actions**, choose **Check Snow’s live manual and prices** for the hosted result. It makes fresh public requests to Snow. It opens the returned pages in Chromium and checks all 121 English manual articles, 1,999 visible blocks and 336 displayed price choices. The two steps each keep their own log. If Snow returns `HTTP 403` or a human check, the log says so and the website run fails. A change to the text or prices also fails its check. The saved product tests can still be green in either case.

To repeat the two live comparisons on a network Snow permits, open a Bash terminal in the project folder. Use Node 24, npm, and curl 7.84 or newer. These steps install a fresh copy of the browser and keep the logs in a fresh folder. On Ubuntu, the browser installer may ask to install system packages.

```bash
node --version
npm --version
curl --version
web_dir="$(mktemp -d)"
export PLAYWRIGHT_BROWSERS_PATH="$web_dir/browsers"
npm install --prefix "$web_dir/tools" --ignore-scripts --no-audit --no-fund --save-exact playwright@1.58.0
export NODE_PATH="$web_dir/tools/node_modules"
"$web_dir/tools/node_modules/.bin/playwright" install --with-deps chromium
```

Run both lines below in that same terminal. `pipefail` makes the shell show a failure even though a second program saves the log. Each successful check prints its own `PASS` line.

```bash
set -o pipefail
node scripts/snow-v64-manual-census.js 2>&1 | tee "$web_dir/manual.log"
node scripts/snow-v64-compute-offers.js "$web_dir/prices.json" 2>&1 | tee "$web_dir/prices.log"
```

Open `manual.log` to check the article and block counts. Open `prices.log` to check that all 336 displayed choices match the reviewed prices. `prices.json` records the time and the price fingerprint. Run `echo "$web_dir"` to see where the files are. If the site denies access, keep that result. Ask Snow which network they permit for an automated public read. If a number or price has changed, compare the new result with the published change before updating any expected value.
