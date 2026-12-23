# Pass the Bowl

Pass the Bowl helps an animal shelter contact its past donors. It ranks them by how likely they are to give and how much, prepares a message for each person, and links to a page where they can choose the next animal to help.

**Demo:** https://bowl.nova01.click. Click "See an example" to try it with made-up donors. No real money is involved.

**Video (2:50):** https://youtu.be/HfXj0gXS6Xo

Built for the Kaggle hackathon [PetFinder.my - AI Fur Good](https://www.kaggle.com/competitions/petfinder-ai-fur-good).

![The list of people to write to, with a ready message](screens/4-messages.png)

![The donor page on a phone](screens/5-donor-phone.png)

## What is real and what is simulated

| Real | Simulated |
|---|---|
| The model and the list, computed in the browser | The payment |
| The messages | The sponsor and the monthly transfer |
| The shared fundraiser and the matching rules | The example shelter, animals and donors |

## Run it

You need [Node.js](https://nodejs.org) 20 or newer. There are no packages to install.

```
node server/server.js
```

Then open http://localhost:8130. Fundraisers are saved in `data/fund/`. You can set `PORT`, `HOST` and `DATA` (the folder) as environment variables, and `PROXY=1` if the server is behind a trusted proxy.

Tests, 32 for the pages and 13 for the server:

```
node --test app/test/
node --test server/test/
```

`python src/build_app.py` builds three standalone HTML files that work without a server.

## The model

The inputs are months since the first gift, months since the last gift, number of gifts, last amount and largest amount. A logistic regression predicts whether the person gives and a ridge regression on the log amount predicts how much. Donors are sorted by the product of the two and the square root of their largest gift. All 32 parameters are in [`app/model.js`](app/model.js).

The training data comes from two US organisations. The table shows what share of all donated money comes from the top 20% of each ranking, measured on people who weren't used for training:

| Who gets the messages | Organisation 1 | Organisation 2 |
|---|--:|--:|
| **This list** | **29.7%** | **61.8%** |
| Largest past gift first | 28.5% | 62.8% |
| Most recent donors first | 23.5% | 32.5% |
| Random people | 20% | 20% |

The model is much better than contacting the most recent donors and about equal to sorting by the largest gift. Details and the checks that failed are in the [notebook](notebook/pass-the-bowl.ipynb).

To train it again (Python 3.13, downloads about 80 MB):

```
pip install -r requirements.txt
python src/get_data.py
python src/train_list.py data/kdd98 data/karlan_list/AER_merged.dta
```

The last command overwrites `app/model.js` and the test data used to compare the JavaScript with Python.

## Files

| Path | Description |
|---|---|
| `app/` | The pages: `index.html` (start page, donor table, messages), `fund.html` (the shelter's fundraiser) and `give.html` (the donor page) |
| `app/core.js` | Reads the donor table and scores it |
| `app/campaign.js` | The rules for gifts, bills and the sponsor's budget, used by both the pages and the server |
| `server/` | Node server for the shared fundraiser |
| `src/train_list.py` | Trains the current model |
| `src/two_orgs.py`, `src/match_check.py`, `src/kdd_check.py` | Checks, with thresholds set before the first run |
| `src/train_ship.py`, `src/ship_cv.py`, `src/small_shelter.py`, `src/old/` | The first model. Careful: `train_ship.py ... export` overwrites the current one |
| `src/walk_*.mjs`, `src/shoot_screens.mjs` | Browser scripts that click through the whole site |
| `src/video_shots.mjs`, `src/video_build.py` | Build the walkthrough video. The large images it needs aren't in this repository |
| `notebook/` | The notebook with all results, and its source |
| `deploy/` | Example setup for a Linux server with nginx |

## Privacy

- The donor table is only read in the browser. The content security policy of that page (`connect-src 'none'`) blocks all network requests, and nothing is kept after the tab is closed.
- The server stores the fundraiser: animals, bills, photos and gift amounts. IP addresses are kept in memory for rate limiting and aren't saved.
- There is no real donor data in this repository. The 300 donors in `app/test/parity.json` and the example table in `app/sample.js` are invented.

This isn't ready for real payments yet. One person currently means one browser, so the payment system would have to check who the donor is, and shelters would have to be verified.

## Data and licences

- Code: [MIT](LICENSE). Text and pictures: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- KDD Cup 1998: Parsa, I. (1998), UCI Machine Learning Repository, [doi:10.24432/C5401H](https://doi.org/10.24432/C5401H), CC BY 4.0. A US national veterans organisation.
- Karlan, D. and List, J. A. (2007), *Does Price Matter in Charitable Giving?*, [doi:10.7910/DVN/27853](https://doi.org/10.7910/DVN/27853), CC0.
- No PetFinder.my data or photos are stored here.

## Use of AI

The code and texts were written with Claude. GPT criticised the plan, the notebook and the texts, and drew the pictures. The narrator's voice in the video was made with ElevenLabs.
