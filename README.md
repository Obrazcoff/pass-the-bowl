# Pass the Bowl

A shelter has people who helped once and no time to write to all of them. Pass the Bowl picks who to write to first, prepares a message for each person, and gives them a page where help passes from one animal to the next.

**Try it:** https://bowl.nova01.click. Press "See an example": there is nothing to upload and no money is taken.

Built for the Kaggle hackathon [PetFinder.my - AI Fur Good](https://www.kaggle.com/competitions/petfinder-ai-fur-good).

![The list of people to write to, with a ready message](screens/4-messages.png)

![The donor page on a phone: news first, then the choice, then the thank-you](screens/5-donor-phone.png)

## What is real and what is simulated

| Real | Simulated |
|---|---|
| The model and the list, computed in the browser | The payment |
| The messages | The sponsor and the monthly transfer |
| The shared fundraiser and the rules that split every ringgit | The example shelter, animals and donors |

## Run it

You need [Node.js](https://nodejs.org) 20 or newer. There are no packages to install.

```
node server/server.js
```

Then open http://localhost:8130. Fundraisers are saved in `data/fund/`. Settings are environment variables: `PORT`, `HOST`, `DATA` (the folder), and `PROXY=1` when the server stands behind one trusted proxy.

Tests, 32 for the pages and 13 for the server:

```
node --test app/test/
node --test server/test/
```

`python src/build_app.py` packs the pages into three files that open with a double click, without a server.

## The model

Five facts about each donor: months since the first gift, months since the last gift, number of gifts, last amount, largest amount. A logistic regression estimates the chance of a gift, a ridge regression its size. The product, moved up for people who once gave a lot, orders the list. The whole model is the 32 numbers in [`app/model.js`](app/model.js).

It learned from two US organisations. If a shelter writes to 20% of its past donors, this is the share of all the money they bring, measured on people the model had not seen:

| Who gets the messages | Organisation 1 | Organisation 2 |
|---|--:|--:|
| **This list** | **29.7%** | **61.8%** |
| Largest past gift first | 28.5% | 62.8% |
| Most recent donors first | 23.5% | 32.5% |
| Random people | 20% | 20% |

The list clearly beats writing to recent donors. Against "largest gift first" it is a tie, and the page says so. The list also missed the pass mark we had set in advance; we shipped it because the model it replaced was much weaker at the second organisation. The [notebook](notebook/pass-the-bowl.ipynb) shows all five checks, including the four that did not pass in full.

To repeat the training (Python 3.13, about 80 MB to download):

```
pip install -r requirements.txt
python src/get_data.py
python src/train_list.py data/kdd98 data/karlan_list/AER_merged.dta
```

The last command rewrites `app/model.js` and the test data that keeps the page and Python in step.

## What is where

| Folder | What is inside |
|---|---|
| `app/` | The pages. `index.html` is the start page, the donor table and the messages; `fund.html` is the shelter's fundraiser; `give.html` is the donor page |
| `app/core.js` | Reads the donor table and scores it |
| `app/campaign.js` | The rules for gifts, bills and the sponsor's budget, used by both the pages and the server |
| `server/` | The small server behind a shared fundraiser |
| `src/train_list.py` | Trains the model that is on the page |
| `src/two_orgs.py`, `src/match_check.py`, `src/kdd_check.py` | The checks, with their thresholds written before the first run |
| `src/train_ship.py`, `src/ship_cv.py`, `src/small_shelter.py`, `src/old/` | The first model, kept for the record. `train_ship.py ... export` would overwrite the current one |
| `src/walk_*.mjs`, `src/shoot_screens.mjs` | Walk the whole path in a real browser with real clicks |
| `src/video_shots.mjs`, `src/video_build.py` | Make the walkthrough video from the live site. The large drawings it needs are not here |
| `notebook/` | The notebook with all results, and its source |
| `deploy/` | An example of running it on a Linux server behind nginx |

## Privacy

- The donor table stays in the browser. The page that reads it is forbidden to connect anywhere, by its own security policy (`connect-src 'none'`), and the table is gone when the tab closes.
- The server keeps only the fundraiser: animals, bills, photos and gift amounts. Visitors' addresses are counted in memory to limit requests and are never written down.
- This repository contains no donor data. The 300 donors in `app/test/parity.json` and the example table in `app/sample.js` are invented.

Before real money flows, two gaps must close: "one person" is one browser today, so the payment system must check identity, and shelters must be verified.

## Data and licences

- Code: [MIT](LICENSE). Text and pictures: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- KDD Cup 1998: Parsa, I. (1998), UCI Machine Learning Repository, [doi:10.24432/C5401H](https://doi.org/10.24432/C5401H), CC BY 4.0. A US national veterans organisation.
- Karlan, D. and List, J. A. (2007), *Does Price Matter in Charitable Giving?*, [doi:10.7910/DVN/27853](https://doi.org/10.7910/DVN/27853), CC0.
- No PetFinder.my data or photos are stored here.

## Use of AI

The code and texts were written with Claude. GPT criticised the plan, the notebook and the texts, and drew the pictures. The narrator's voice in the video was made with ElevenLabs.
