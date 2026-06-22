# Data Science MTech Final Project Research Report

> Converted from PDF. The original is available as a download.

Data Science M.Tech Final-Year Project
Research Report
60+ Industry-Relevant, Research-Oriented Project Ideas
with Rankings, Role-Based Career Mapping, and Implementation Roadmaps
Prepared For Final-Year M.Tech (CSE - AI & ML), Maharashtra, India
Focus Area Data Science / Applied ML / Decision Intelligence
Goals Strong project, research paper, placements, startup potential
Report Length Comprehensive academic advisory report
Prepared By Senior Data Scientist, AI Researcher & Hiring Manager (Advisory)
Date June 2026

-- 1 of 89 --

Executive Summary
This report is a senior-advisory deliverable for a final-year M.Tech (CSE, AI & ML) student in Maharashtra,
India, aimed at selecting a Data Science project that simultaneously maximises placement readiness,
research publication potential, and post-degree optionality (startup, PhD, or senior IC roles). It compiles 60
carefully chosen project ideas across eight high-demand verticals: Business Analytics, Financial Data
Science, Healthcare Analytics, Time Series Forecasting, Social Media & Consumer Analytics, Supply Chain
& Logistics, Government & Smart City Analytics, and Advanced Research-Oriented Data Science.
Every idea is filtered against four lenses: (i) measurable real-world impact, (ii) availability of credible open
datasets so the work is reproducible inside a one-year M.Tech window, (iii) a defensible research delta over
the most recent state of the art (drawing on NeurIPS, ICML, KDD, IEEE, ACM, arXiv and major industry
research labs), and (iv) hiring signal for Indian and global employers across FAANG, Indian product unicorns,
BFSI, healthcare, supply-chain, and public-sector analytics teams.
The report avoids saturated beginner tracks (Titanic, Iris, basic churn, vanilla sentiment, simple sales
dashboards). Every recommendation incorporates at least one of the modern levers that recruiters and
reviewers now look for: causal inference, graph learning, foundation models, probabilistic forecasting, RL for
decisioning, federated/private learning, explainability, or data-centric AI.
Beyond ideation, the report ranks the Top 15 projects, maps the Top 5 by role (Data Scientist, ML Engineer,
Business Analyst, Research Scientist, Founder, etc.), and provides a 10-phase implementation roadmap for
the Top 10. A final recommendation block tiers ideas by ease, placement value, publication likelihood, startup
potential, M.Tech thesis fit, and Kaggle competition suitability so the student can self-select based on
personal constraints.
Top-level recommendation: for a placement-and-publication blended outcome, the strongest defaults are
Multimodal Sepsis Early-Warning, Probabilistic Demand Forecasting with Hierarchical
Reconciliation, Graph-Based Anti-Money Laundering Detection, Spatio-Temporal Traffic Forecasting,
and Federated Credit Scoring. Each combines a credible research delta with operational metrics that hiring
managers can interrogate in interviews.

-- 2 of 89 --

Table of Contents

1. Executive Summary
2. How to Use This Report
3. Evaluation Framework &amp; Scoring Rubric
4. Project Catalog (60 ideas)
   4.1 Business Analytics (8)
   4.2 Financial Data Science (8)
   4.3 Healthcare Analytics (8)
   4.4 Time Series Forecasting (8)
   4.5 Social Media &amp; Consumer Analytics (6)
   4.6 Supply Chain &amp; Logistics Analytics (6)
   4.7 Government &amp; Smart City Analytics (6)
   4.8 Advanced Research-Oriented Data Science (10)
5. Cross-Project Comparison Tables
6. Top 15 Recommended Projects (Ranked Deep Dive)
7. Special Analysis: Best Projects by Career Track
8. Implementation Roadmap for the Top 10 (10-Phase Plan)
9. Final Recommendations (Easiest / Placement / Publication / Startup / Thesis / Kaggle)
10. Career &amp; Research Guidance
11. References &amp; Reading List

-- 3 of 89 --

2. How to Use This Report
   • If you have already chosen a vertical (e.g., FinTech, Healthcare): jump to that section in the Project
   Catalog, then cross-check the same project number in the Top 15 ranking and the Career Track mapping
   (Section 7).
   • If you are undecided: read Section 6 (Top 15) and Section 9 (Final Recommendations) first. Then sample
   2-3 ideas from the catalog whose datasets you can already access (Indian government open data, Kaggle,
   HuggingFace, MIMIC, etc.).
   • If your primary goal is publication: prioritise projects flagged with Research score >= 8. Most lie in
   Sections 4.3 (Healthcare), 4.4 (Time Series), and 4.8 (Advanced Research).
   • If your primary goal is placement: filter by Resume Impact >= 8 and by tech stack overlap with target
   roles (MLOps, PySpark, GNNs, RecSys, LLMs).
   • If you intend to convert the project into a startup: see Section 9 (Top 5 Startup Opportunities) and
   Section 7 (Founder track).
   Each project follows the same 19-field template so they can be compared apples-to-apples. Scores are
   calibrated on a 1-10 scale relative to other M.Tech-feasible Data Science projects, not against industry-scale
   production systems.

-- 4 of 89 --

3. Evaluation Framework & Scoring Rubric
   Each project is rated on three composite scores. Below is the rubric used.
   Score Startup Potential (1-10) Research Publication (1-10) Resume Impact (1-10)
   9-10 Clear monetisable wedge, defensible moat, SaaS-ready, large TAM Methodological novelty + new benchmark; top-tier venue feasible Signals senior-IC capability, rare skill stack, FAANG/qu
   7-8 Strong B2B problem; pilots possible with mid-size firms Solid workshop/CVPR-W/EMNLP-W or Q1 journal feasible Strong for product-DS, ML-eng, applied research roles
   5-6 Useful tool, mostly services-driven, harder to scale Reproducible empirical study; conference poster level Solid for analyst/junior DS roles
   3-4 Limited TAM or commoditised Mostly reproduction with minor delta Generic, easily matched by other candidates
   1-2 No monetisation path Already saturated literature Will not differentiate the resume
   Difficulty levels: Intermediate (well-trodden methods, novel application), Advanced (state-of-the-art methods

- non-trivial engineering), Research (genuine methodological contribution expected).

-- 5 of 89 --

4. Project Catalog (60 Ideas)
   The catalog is divided into eight subsections. Each project is presented on its own block with the same
   19-field template so they remain directly comparable.

-- 6 of 89 --

4.1 Business Analytics (Projects 1-8)
#1. Multi-Touch Attribution with Causal Uplift Modeling
Difficulty: Advanced | Startup: 8/10 | Research: 7/10 | Resume: 9/10 | Timeline: 5-6 months (1 mo data +
EDA, 2 mo modeling, 1 mo causal validation, 1 mo deployment + paper).
Problem Statement: Standard last-click and Markov attribution mis-credit marketing channels because they ignore the
counterfactual: would the user have converted without the touch?
Real-World Use Case: A D2C e-commerce or fintech app reallocating crore-level marketing budget across Google Ads,
Meta, influencer, and CRM channels.
Why This Problem Matters: Indian D2C and fintech firms over-spend 20-35% on poorly attributed channels. Correct
attribution directly raises ROAS and unlocks more aggressive growth budgets.
Existing Solutions: Last-click, position-based, time-decay, Markov-chain attribution (Shao & Li 2011), Shapley value
attribution, Google Attribution 360.
Gaps in Existing Solutions: Most models are correlational, not causal. They do not handle interference between
channels, time-varying confounders, or heterogeneous treatment effects across user cohorts.
Proposed Solution: Combine causal inference (doubly robust estimators, X-Learner, Causal Forest) with sequence
models (transformer over touch history) to estimate individual-level uplift per channel. Validate on randomised holdout
campaigns.
Dataset Sources: Criteo Uplift Dataset, Lifelines/Hillstrom email marketing dataset, simulated MMM data, anonymised
partner D2C clickstream.
Technologies: Python, PyTorch, EconML, CausalML, DoWhy, Spark, dbt, Airflow.
Data Science Concepts Used: Causal inference, counterfactual reasoning, sequence modeling, A/B test design,
propensity scoring.
Machine Learning Models: X-Learner, T-Learner, DR-Learner, Causal Forest, Transformer encoder, Survival CoxPH
for time-to-convert.
Statistical Techniques: Inverse propensity weighting, double machine learning, bootstrapped confidence intervals.
Visualization Requirements: Channel uplift waterfall, per-cohort treatment effect heatmaps, budget reallocation
simulator dashboard.
Research Contribution: A reproducible benchmark comparing 5 uplift estimators under interference; novel
transformer-based touch encoder.
Industry Relevance: High - growth/performance marketing teams at every D2C and BFSI firm.
Expected Outcome: Production-grade attribution API + Streamlit budget simulator + 8-10 page paper to a
marketing-science workshop.

-- 7 of 89 --

#2. Real-Time Dynamic Pricing for E-Commerce using Contextual Bandits + RL
Difficulty: Advanced | Startup: 9/10 | Research: 7/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Static rule-based pricing leaves margin on the table for fast-moving SKUs and fails to react to
competitor moves, demand shocks, and inventory pressure.
Real-World Use Case: Marketplaces (Flipkart, Meesho), travel (MakeMyTrip), and quick-commerce (Zepto, Blinkit)
needing per-SKU, per-region, per-minute prices.
Why This Problem Matters: A 1% improvement in pricing optimisation typically lifts EBITDA by 8-11% (McKinsey). It is
the highest-leverage analytics lever after demand forecasting.
Existing Solutions: Cost-plus pricing, rule engines, basic elasticity regressions, Amazon-style competitor-tracking
heuristics, Thompson-sampling bandits.
Gaps in Existing Solutions: Few solutions handle long-horizon credit assignment, fairness across customer segments,
or constraint satisfaction (min margin, inventory, brand guardrails) jointly.
Proposed Solution: Constrained contextual-bandit + offline RL hybrid: contextual LinUCB / Neural Thompson Sampling
for exploration on new SKUs, Conservative Q-Learning on logged data for established SKUs, with Lagrangian constraints
on minimum margin and inventory.
Dataset Sources: Olist Brazilian e-commerce, Walmart M5, Retailrocket, synthetic from a calibrated demand simulator.
Technologies: PyTorch, Vowpal Wabbit, RLlib, FastAPI, Redis (low-latency feature store), Kafka.
Data Science Concepts Used: Contextual bandits, offline RL, demand elasticity, constrained optimisation, off-policy
evaluation.
Machine Learning Models: Neural Thompson Sampling, LinUCB, CQL, BCQ, gradient-boosted elasticity model as the
demand simulator.
Statistical Techniques: Off-policy evaluation (IPS, doubly robust), regret bounds, A/B test power analysis.
Visualization Requirements: Real-time pricing dashboard, elasticity curves, exploration vs exploitation tracker,
margin-vs-demand pareto.
Research Contribution: Constrained off-policy evaluation in retail; reproducible bandit benchmark on M5.
Industry Relevance: Very high - retail, travel, ride-hailing, hotels, ad-tech.
Expected Outcome: Simulator + bandit/RL agent + interactive dashboard + workshop paper at RecSys / KDD-ADS.

-- 8 of 89 --

#3. Customer Lifetime Value with Survival Analysis & Transformers
Difficulty: Advanced | Startup: 7/10 | Research: 7/10 | Resume: 8/10 | Timeline: 4-5 months.
Problem Statement: Traditional BG/NBD and Pareto/NBD CLV models assume Poisson purchases and exponential
dropout, which break for subscription and quick-commerce businesses.
Real-World Use Case: SaaS, OTT (Hotstar, JioCinema), insurance renewals, B2B SaaS upsell planning.
Why This Problem Matters: CLV drives CAC budgets, segmentation, and revenue forecasts. Poor CLV models mean
over-spending on acquisition and ignoring at-risk high-value users.
Existing Solutions: BG/NBD, Pareto/NBD, Gamma-Gamma, basic LSTM regressors, Lifetimes Python library.
Gaps in Existing Solutions: Most models do not handle censored data correctly, ignore product mix, and cannot
incorporate intervention features (e.g., a discount campaign).
Proposed Solution: Deep survival model (DeepSurv / DeepHit) for time-to-churn combined with a transformer that
encodes event sequences (orders, support tickets, app sessions). Outputs a full survival curve and conditional expected
revenue.
Dataset Sources: Online Retail II, KKBox churn (subscription), Brazilian Olist, synthetic SaaS data.
Technologies: PyTorch, pycox, lifelines, MLflow, dbt, Snowflake / BigQuery.
Data Science Concepts Used: Survival analysis, sequence modeling, censoring, hazard functions, calibration.
Machine Learning Models: DeepHit, DeepSurv, CoxPH, Transformer encoder, Gradient-boosted regressor for spend.
Statistical Techniques: Concordance index (C-index), Brier score, integrated Brier score, calibration plots.
Visualization Requirements: Survival curves per cohort, CLV distribution histograms, retention waterfalls.
Research Contribution: A reproducible benchmark of deep survival vs BG/NBD on three public datasets.
Industry Relevance: Very high - SaaS, OTT, insurance, telecom, fintech.
Expected Outcome: PyPI package + Streamlit cohort explorer + paper.

-- 9 of 89 --

#4. Probabilistic Demand Forecasting with Hierarchical Reconciliation
Difficulty: Advanced | Startup: 8/10 | Research: 8/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Demand forecasts at SKU-store-day level need to roll up consistently to region-week and
national-month, while expressing uncertainty - not just point forecasts.
Real-World Use Case: Retail (DMart, Reliance Retail), QSR (Domino's), pharma distribution, FMCG (HUL, Marico).
Why This Problem Matters: A 10% MAPE improvement in demand forecasting typically reduces stockouts by 20-30%
and inventory carrying cost by 10-15%.
Existing Solutions: Holt-Winters, ARIMA per SKU, Prophet, DeepAR, N-BEATS, MinT reconciliation.
Gaps in Existing Solutions: Most pipelines forecast point estimates and reconcile post-hoc, breaking calibration. Few
combine global deep models with probabilistic hierarchical reconciliation natively.
Proposed Solution: Global Temporal Fusion Transformer (TFT) producing quantile forecasts at the leaf, then
end-to-end probabilistic reconciliation (PROFHIT / HierE2E) to enforce hierarchical coherence while preserving
calibration.
Dataset Sources: M5 Walmart, Corporacion Favorita, Rossmann, Indian Open Government retail data, internal D2C if
available.
Technologies: PyTorch Forecasting, GluonTS, NeuralForecast, MLflow, Airflow, DuckDB.
Data Science Concepts Used: Probabilistic forecasting, quantile loss, hierarchical reconciliation, global vs local models.
Machine Learning Models: TFT, N-BEATSx, DeepAR, NHITS, Chronos / TimeGPT as zero-shot baseline.
Statistical Techniques: Quantile loss, CRPS, MASE, energy score, calibration tests.
Visualization Requirements: Prediction-interval fan charts, reliability diagrams, hierarchy drilldown.
Research Contribution: Novel hybrid of TFT + HierE2E with ablation on calibration trade-offs.
Industry Relevance: Very high - retail, FMCG, pharma, energy, logistics.
Expected Outcome: OSS forecasting toolkit + paper at IJF or KDD-Forecasting workshop.

-- 10 of 89 --

#5. Next-Best-Action Engine using Contextual Bandits for CRM
Difficulty: Advanced | Startup: 8/10 | Research: 6/10 | Resume: 8/10 | Timeline: 4-5 months.
Problem Statement: CRM teams blast the same offer to entire segments instead of choosing the right offer for each
user at the right moment.
Real-World Use Case: Banking (HDFC, ICICI), telecom (Jio, Airtel), insurance cross-sell, edtech upgrades.
Why This Problem Matters: Personalised NBA lifts conversion 25-40% vs segment-blast campaigns (Forrester) and
reduces unsubscribe rates.
Existing Solutions: Rule-based segmentation, propensity scoring (LightGBM), Salesforce Einstein NBA.
Gaps in Existing Solutions: Static propensity models suffer feedback loops and never learn from non-action. They
rarely handle exploration or delayed reward.
Proposed Solution: Contextual bandit framework (LinUCB, Neural Bandit) selecting from an action set (offer types,
channels, send times) with reward = downstream conversion + revenue. Counterfactual policy evaluation on logged data.
Dataset Sources: Movielens (proxy), Yahoo R6A news click logs, Criteo CRTo, simulated CRM data.
Technologies: VW, RLlib, FastAPI, Kafka, dbt, Looker.
Data Science Concepts Used: Contextual bandits, off-policy evaluation, exploration vs exploitation, reward shaping.
Machine Learning Models: LinUCB, Neural Thompson Sampling, LightGBM propensity baseline, Doubly Robust
estimator.
Statistical Techniques: IPS, SNIPS, DR, simulator-based regret curves.
Visualization Requirements: Action distribution by segment, lift over baseline by cohort, exploration heatmap.
Research Contribution: Benchmark of bandits vs supervised propensity on a public CRM-style dataset.
Industry Relevance: High - any business with a CRM and offer catalogue.
Expected Outcome: Bandit microservice + dashboard + workshop paper.

-- 11 of 89 --

#6. Bayesian Marketing Mix Modeling (MMM) for Mid-Market Indian Brands
Difficulty: Advanced | Startup: 8/10 | Research: 6/10 | Resume: 8/10 | Timeline: 4 months.
Problem Statement: Apple ATT and cookie deprecation broke pixel-based attribution; brands are returning to MMM but
most open MMM tooling assumes US-style data and frequencies.
Real-World Use Case: Indian D2C brands (mamaearth, boAt), regional FMCG, agency teams (GroupM, dentsu).
Why This Problem Matters: MMM is back in demand - Google's Meridian and Meta's Robyn are 2024-2025 releases.
There is room for an India-aware, Bayesian, hierarchical MMM with priors fit to Indian media costs and saturation curves.
Existing Solutions: Robyn (Meta), Meridian (Google), LightweightMMM (Google), PyMC-Marketing.
Gaps in Existing Solutions: Indian context: regional festivals, GRP-vs-impressions blend, vernacular OTT spend, weak
baselines for new channels (CTV, influencer).
Proposed Solution: Hierarchical Bayesian MMM in PyMC with India-specific priors, festival regressors (Diwali, Onam,
IPL), adstock + Hill saturation per channel, partial pooling across brand SKUs.
Dataset Sources: Synthetic from a calibrated DGP + open ad-spend benchmarks + scraped GRP data.
Technologies: PyMC, NumPyro, PyMC-Marketing, Streamlit.
Data Science Concepts Used: Bayesian hierarchical modelling, adstock, saturation, partial pooling, posterior predictive
checks.
Machine Learning Models: Hierarchical Bayesian regression with adstock and Hill transforms.
Statistical Techniques: MCMC diagnostics (R-hat, ESS), posterior predictive checks, ROAS posterior intervals.
Visualization Requirements: Channel contribution stacked area, saturation curves, budget reallocation Pareto.
Research Contribution: An open MMM benchmark with India-specific simulator and priors.
Industry Relevance: High and growing - the post-cookie world makes MMM central again.
Expected Outcome: OSS PyPI package + paper at marketing science venue.

-- 12 of 89 --

#7. Churn Prevention with Causal Treatment Effect Estimation
Difficulty: Advanced | Startup: 7/10 | Research: 7/10 | Resume: 8/10 | Timeline: 4 months.
Problem Statement: Standard churn models predict who will leave but not who to save - the right action is to target
users where retention spend changes the outcome, i.e., positive uplift.
Real-World Use Case: Telecom, OTT, SaaS, neobanks - any subscription business with retention budget.
Why This Problem Matters: A typical telco wastes 60% of retention spend on users who would have stayed anyway
(Verbeke 2014). Causal targeting flips this.
Existing Solutions: LightGBM churn classifiers + manual segmentation, Salesforce Einstein churn.
Gaps in Existing Solutions: Models target by risk, not by treatment effect. They also ignore interference and
time-varying confounding.
Proposed Solution: X-Learner / DR-Learner using causal forests on retention-campaign logs;
persuadable-vs-sleeping-dog quadrant analysis; A/B validation plan.
Dataset Sources: KKBox, IBM Telco, Hillstrom email, simulated subscription data.
Technologies: EconML, CausalML, scikit-learn, PyTorch, MLflow.
Data Science Concepts Used: Causal inference, uplift modeling, four-quadrant segmentation, IPW.
Machine Learning Models: Causal Forest, X-Learner, DR-Learner, T-Learner, classifier baseline.
Statistical Techniques: Qini curve, uplift AUC, Athey-Wager honest splitting.
Visualization Requirements: Qini curves, persuadable-vs-sure-thing map, ROI per saved user.
Research Contribution: Comparative study of uplift estimators on three public churn datasets.
Industry Relevance: Very high - telecom, OTT, SaaS, fintech.
Expected Outcome: Open Qini-benchmark + dashboard + paper.

-- 13 of 89 --

#8. Retail Assortment Optimisation with Graph Neural Networks
Difficulty: Advanced | Startup: 8/10 | Research: 8/10 | Resume: 8/10 | Timeline: 6 months.
Problem Statement: Which SKUs should a store carry? Substitution and complementarity between products are
graph-structured and badly captured by ANOVA-style methods.
Real-World Use Case: Modern trade chains (DMart, Reliance Retail), kirana digitisation (Udaan, ElasticRun),
Q-commerce dark stores.
Why This Problem Matters: Better assortment lifts revenue per square foot by 8-15% and reduces stockouts of
demanded substitutes.
Existing Solutions: Choice models (MNL), demand-transfer matrices, simple market-basket rules.
Gaps in Existing Solutions: Linear MNL ignores complex co-purchase graphs. Existing GNN work mostly targets
recommendation, not assortment under shelf constraints.
Proposed Solution: Heterogeneous GNN over (product, store, customer) graph to estimate substitution +
complementarity; then ILP / submodular optimisation under shelf-space and margin constraints.
Dataset Sources: Instacart, Dunnhumby, Olist, Indian Open Government retail data.
Technologies: PyG / DGL, Gurobi or OR-Tools, dbt, Streamlit.
Data Science Concepts Used: Graph learning, choice modelling, combinatorial optimisation, submodularity.
Machine Learning Models: HeteroGNN, GraphSAGE, Multinomial Logit baseline, Submodular greedy + ILP.
Statistical Techniques: Hit-rate, MNL log-likelihood, counterfactual revenue lift simulation.
Visualization Requirements: Substitution heatmap, optimal assortment recommendation by store cluster.
Research Contribution: First open benchmark for GNN-based assortment optimisation.
Industry Relevance: High - retail, Q-commerce, B2B distribution.
Expected Outcome: Open dataset + GNN library + workshop paper at KDD-ADS.

-- 14 of 89 --

4.2 Financial Data Science (Projects 9-16)
#9. Graph-Based Anti-Money Laundering (AML) on Transaction Networks
Difficulty: Research | Startup: 9/10 | Research: 9/10 | Resume: 10/10 | Timeline: 6 months.
Problem Statement: Layered money laundering forms cycles and fan-out patterns invisible to per-transaction rule
engines, producing 95%+ false-positive rates in tier-1 banks.
Real-World Use Case: Indian banks (HDFC, SBI), payment processors (Razorpay, PayU), crypto compliance
(CoinDCX).
Why This Problem Matters: RBI and FATF compliance burden has crossed Rs 5000 crore p.a. in Indian BFSI.
Reducing false positives by 30% saves hundreds of compliance FTEs.
Existing Solutions: Rule engines, isolation forest, basic XGBoost on aggregated features, IBM Safer Payments.
Gaps in Existing Solutions: Most production systems do not exploit graph topology; few use temporal graphs; the
labelled AMLSim dataset is now standard but underused with modern T-GNNs.
Proposed Solution: Temporal heterogeneous graph neural network on (account, transaction, device) graph with
self-supervised pretraining, then supervised fine-tuning on AMLSim and IBM-AMLWorld.
Dataset Sources: IBM AMLWorld (2023), AMLSim, Elliptic Bitcoin, Kaggle PaySim.
Technologies: PyG, DGL, PyTorch, Neo4j, Spark GraphFrames, FastAPI, FAISS.
Data Science Concepts Used: Graph learning, temporal graphs, self-supervised learning, anomaly detection, class
imbalance.
Machine Learning Models: T-GNN, TGAT, GraphSAINT, GraphSAGE, XGBoost baseline, Isolation Forest.
Statistical Techniques: PR-AUC at low FPR, Brier, calibration on imbalanced data.
Visualization Requirements: Suspicious-cycle subgraph visualiser, alert explorer, FPR vs detection-rate Pareto.
Research Contribution: A reproducible temporal-GNN benchmark on AMLWorld; novel self-supervised pretext task.
Industry Relevance: Very high - every regulated bank and payment processor.
Expected Outcome: OSS GNN library + Streamlit alert explorer + paper at KDD / IEEE Big Data.

-- 15 of 89 --

#10. Explainable Credit Scoring for Thin-File and First-Time Borrowers
Difficulty: Advanced | Startup: 9/10 | Research: 8/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: Bureau scores (CIBIL) fail for 250M+ Indians with no credit history; alternative-data scoring models
work but are opaque, blocking regulatory acceptance.
Real-World Use Case: NBFCs (Bajaj, Tata Capital), small-ticket personal loans, Buy-Now-Pay-Later (Simpl, LazyPay),
MSME lending.
Why This Problem Matters: Financial inclusion is a national priority. RBI's Digital Lending Guidelines mandate
explainability, and SHAP-only explanations are increasingly seen as insufficient.
Existing Solutions: Logistic regression on bureau scores, LightGBM on bureau + bank-statement features,
ZestFinance, CreditVision.
Gaps in Existing Solutions: Limited use of alternative data (UPI, telecom, utility), missing explainability beyond SHAP,
no concept-bottleneck or rule-extraction layers, no fairness audit.
Proposed Solution: Hybrid model: monotonic LightGBM + Neural Additive Model (NAM) trained on bureau +
bank-statement + UPI + telecom features, with SHAP + counterfactual explanations and fairness audit across gender,
region, and age.
Dataset Sources: Home Credit Default Risk, Lending Club, Indian MSME open data, synthetic UPI transaction
simulator.
Technologies: LightGBM (monotonic), PyTorch, NAM, Aequitas, FairLearn, MLflow.
Data Science Concepts Used: Credit scoring, monotonicity, glass-box modelling, counterfactual explanation,
algorithmic fairness.
Machine Learning Models: Monotonic LightGBM, NAM, Logistic regression baseline, DiCE counterfactuals.
Statistical Techniques: KS statistic, Gini, PSI, calibration, AIF360 fairness metrics.
Visualization Requirements: Score-band stability, per-feature partial dependence, fairness disparity dashboard.
Research Contribution: Open benchmark of glass-box vs SHAP-only explanations on credit data; fairness audit
framework.
Industry Relevance: Very high - every NBFC, BNPL, neobank.
Expected Outcome: OSS package + RBI-style explainability report + paper at FAccT / KDD-FinTech.

-- 16 of 89 --

#11. Reinforcement Learning Portfolio Optimisation with Risk Constraints
Difficulty: Research | Startup: 8/10 | Research: 8/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Classical Markowitz mean-variance optimisation is unstable, ignores transaction costs, and is
single-period; modern markets demand multi-period, regime-aware decisions.
Real-World Use Case: Robo-advisors (Smallcase, INDmoney), HNI wealth management, hedge-fund prototyping.
Why This Problem Matters: RL portfolio managers now run pilots at JPM, Bridgewater, and Indian quant shops. There
is appetite for explainable, constrained-RL solutions.
Existing Solutions: Markowitz, Black-Litterman, Risk Parity, basic DQN/PPO portfolio agents, FinRL library.
Gaps in Existing Solutions: Few works enforce CVaR or max-drawdown as hard constraints inside the RL loop;
reproducibility is poor; benchmarks rarely cover Indian equity universe.
Proposed Solution: Constrained PPO with CVaR Lagrangian on a curated NIFTY-200 + global ETF universe, regime
detection via HMM, transaction-cost-aware reward, walk-forward backtesting.
Dataset Sources: NSE Bhavcopy, Yahoo Finance, Quandl, NSEpy, FRED macro factors.
Technologies: FinRL, Stable-Baselines3, PyTorch, Backtrader, Optuna.
Data Science Concepts Used: Constrained RL, CVaR, regime modelling, walk-forward validation, transaction cost
modelling.
Machine Learning Models: PPO, Constrained PPO, SAC, HMM regime detector, Markowitz baseline.
Statistical Techniques: Sharpe, Sortino, max drawdown, CVaR, turnover.
Visualization Requirements: Equity curves, drawdown plots, allocation Sankey, regime overlay.
Research Contribution: Benchmark of constrained RL portfolio agents on NIFTY-200; reproducible code.
Industry Relevance: High - wealth-tech, quant funds.
Expected Outcome: OSS FinRL extension + research paper + Smallcase-style demo.

-- 17 of 89 --

#12. Real-Time UPI Fraud Detection with Streaming Graph Features
Difficulty: Research | Startup: 9/10 | Research: 8/10 | Resume: 10/10 | Timeline: 6 months.
Problem Statement: UPI fraud (deepfake-scams, mule accounts, social-engineering) scaled to 14M+ complaints in
2024; rule engines have less than 200ms to decide and need to reason over evolving social graphs.
Real-World Use Case: NPCI, banks, payment apps (PhonePe, GPay, Paytm).
Why This Problem Matters: UPI is now 80%+ of Indian retail digital payments. Even a 0.01% fraud rate is hundreds of
crores per quarter.
Existing Solutions: Rule engines, RTGS heuristics, basic XGBoost on aggregated features.
Gaps in Existing Solutions: Latency-critical graph features are hard. Most academic GNN work assumes offline
graphs; streaming, temporal, sub-second inference is largely unexplored in published work.
Proposed Solution: Streaming graph feature store (Memgraph/Neo4j Streams) + lightweight T-GNN inference under
100ms, with cascade architecture: fast filter -> heavier model for borderline cases.
Dataset Sources: IEEE-CIS Fraud, PaySim, synthetic UPI graph with mule-account simulator.
Technologies: Kafka, Flink, Memgraph, PyG, ONNX Runtime, FastAPI.
Data Science Concepts Used: Streaming systems, temporal graph learning, latency-aware inference, cascade
modelling.
Machine Learning Models: T-GNN (compact), XGBoost cascade filter, Isolation Forest baseline.
Statistical Techniques: Recall at FPR less-than 0.1%, time-to-detect, alert latency.
Visualization Requirements: Real-time alert stream, mule-account subgraph, latency SLO dashboard.
Research Contribution: Streaming GNN benchmark + cascade architecture novelty.
Industry Relevance: Extremely high - NPCI, all Indian banks.
Expected Outcome: Streaming demo + paper at IEEE Big Data / KDD-ADS.

-- 18 of 89 --

#13. Limit Order Book Forecasting using Deep Sequence Models
Difficulty: Research | Startup: 6/10 | Research: 8/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: High-frequency traders need to predict short-horizon mid-price moves from level-2 order book data;
classic econometric models fail at microsecond scale.
Real-World Use Case: HFT desks, prop-trading firms, market makers (Tower, Jane Street style, Indian options market).
Why This Problem Matters: Indian options volumes are the largest in the world; even small alpha on micro-price
prediction is monetisable.
Existing Solutions: DeepLOB (Zhang 2018), CNN-LSTM on LOB, Order Flow Imbalance baselines.
Gaps in Existing Solutions: Few works use modern transformers or state-space models (Mamba) on LOB; calibration
to actual fill probabilities is poor.
Proposed Solution: Replicate DeepLOB baseline, then propose a state-space model (S4 / Mamba) on multi-level LOB
events with calibrated outputs (isotonic), evaluated on FI-2010 and crypto LOB data.
Dataset Sources: FI-2010 (Finnish stocks), LOBSTER NASDAQ samples, public crypto LOB (Binance), if accessible
NSE depth data.
Technologies: PyTorch, Mamba-ssm, Numpy, MLflow.
Data Science Concepts Used: High-frequency microstructure, sequence modelling, state-space models, calibration.
Machine Learning Models: DeepLOB (baseline), Transformer, S4/Mamba.
Statistical Techniques: Cohen's kappa, F1 across 3 classes (down/stable/up), Sharpe of toy trader.
Visualization Requirements: LOB heatmap, prediction confidence over time, PnL curves.
Research Contribution: State-space models on LOB - a publishable delta over DeepLOB.
Industry Relevance: Niche but very high pay - HFT, market-making.
Expected Outcome: Open benchmark + paper at ICAIF / NeurIPS-FinML workshop.

-- 19 of 89 --

#14. ESG-Adjusted Asset Allocation via Multi-Objective Optimisation
Difficulty: Advanced | Startup: 7/10 | Research: 7/10 | Resume: 8/10 | Timeline: 4 months.
Problem Statement: ESG investing is mandated for many sovereign-wealth and pension funds, but ESG-scoring is
noisy and combining ESG with risk-return is a multi-objective problem.
Real-World Use Case: ESG funds, sovereign and pension funds, robo-advisors offering ESG portfolios.
Why This Problem Matters: SEBI's BRSR (Business Responsibility and Sustainability Reporting) became mandatory
for top-1000 listed firms; demand for ESG-aware portfolios is growing.
Existing Solutions: MSCI ESG scoring + tilt, simple exclusion screens, basic multi-objective Markowitz.
Gaps in Existing Solutions: ESG-score uncertainty rarely propagated; few works use NSGA-II or robust optimisation on
Indian equities; no public benchmark.
Proposed Solution: Build an open ESG-adjusted optimiser using NSGA-III with risk, return, and ESG-uncertainty
objectives, validated on NIFTY-200 with BRSR-derived ESG features.
Dataset Sources: NSE Bhavcopy, BRSR filings (scrape SEBI), MSCI/Refinitiv ESG (if available), Sustainalytics
samples.
Technologies: Pymoo, cvxpy, Backtrader, Python.
Data Science Concepts Used: Multi-objective optimisation, Pareto frontiers, robust optimisation, ESG modelling.
Machine Learning Models: NSGA-III, NSGA-II, Markowitz baseline, CVaR optimiser.
Statistical Techniques: Hypervolume, IGD, Sharpe per ESG tier.
Visualization Requirements: 3D Pareto frontier, ESG-vs-return scatter, sector allocation.
Research Contribution: First open Indian ESG-portfolio benchmark using BRSR data.
Industry Relevance: High - growing ESG mandate in India.
Expected Outcome: OSS optimiser + paper at sustainable-finance journal.

-- 20 of 89 --

#15. Synthetic Tabular Data Generation for Financial Privacy
Difficulty: Research | Startup: 9/10 | Research: 9/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Banks cannot share real customer data for research or vendor PoCs without violating DPDP Act
2023; synthetic data is the unblocker but quality and privacy must be proven.
Real-World Use Case: Banks sharing data with fintech partners, internal model development, regulator-bank data
exchange.
Why This Problem Matters: DPDP Act has made data sharing far costlier; synthetic data is a $1B+ global market
(Gartner 2024).
Existing Solutions: CTGAN, TVAE, SDV library, Gretel, MOSTLY.AI, Synthea (healthcare).
Gaps in Existing Solutions: Most works do not quantify the privacy-utility trade-off jointly with differential privacy or
membership-inference attacks; financial multi-table consistency is weakly handled.
Proposed Solution: Differentially private CTGAN/TVAE pipeline for relational financial data, evaluated with downstream
ML utility, statistical similarity, and membership-inference attack resistance.
Dataset Sources: Lending Club, Home Credit, German Credit, IBM AML; treat as private datasets.
Technologies: SDV, CTGAN, Opacus (DP-SGD), TensorFlow Privacy.
Data Science Concepts Used: Differential privacy, GANs, VAEs, membership inference attacks, utility evaluation.
Machine Learning Models: DP-CTGAN, DP-TVAE, diffusion-tabular (TabDDPM).
Statistical Techniques: Membership inference AUC, Train-on-Synthetic-Test-on-Real accuracy, marginal distributions,
correlations.
Visualization Requirements: Distribution overlay plots, MIA attack ROC, utility vs epsilon curve.
Research Contribution: Privacy-utility benchmark on financial data; novel DP-aware GAN training.
Industry Relevance: Very high - all regulated industries.
Expected Outcome: OSS library + paper at PETS / KDD / NeurIPS-PriML.

-- 21 of 89 --

#16. Federated Learning for Credit Scoring Across Banks
Difficulty: Research | Startup: 8/10 | Research: 9/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Banks cannot pool customer data, yet a credit score trained on multi-bank data would be far more
accurate, especially for cross-bank fraud rings.
Real-World Use Case: Consortium of NBFCs or banks, RBI sandbox pilots, account aggregator ecosystem.
Why This Problem Matters: Account Aggregator framework + DPDP make federated learning the natural architecture
for cross-bank ML.
Existing Solutions: Centralised credit scoring, FedAvg, FATE, Flower, NVIDIA FLARE.
Gaps in Existing Solutions: Few works study FL on highly non-IID financial data with formal differential privacy and
Byzantine robustness; no Indian-context benchmark.
Proposed Solution: Federated credit scoring framework with FedProx + secure aggregation + DP noise, evaluated on
partitioned Home Credit + Lending Club to simulate cross-bank non-IID data.
Dataset Sources: Home Credit, Lending Club, German Credit (partition into 5 'banks').
Technologies: Flower, PyTorch, Opacus, gRPC.
Data Science Concepts Used: Federated learning, differential privacy, non-IID data, secure aggregation,
communication efficiency.
Machine Learning Models: FedAvg, FedProx, FedAdam, DP-FedAvg.
Statistical Techniques: Per-client AUC, communication-rounds-to-target accuracy, DP epsilon spent.
Visualization Requirements: Per-bank performance heatmap, convergence curves, privacy accountant chart.
Research Contribution: Indian-context FL credit benchmark + DP integration paper.
Industry Relevance: High - account aggregator ecosystem.
Expected Outcome: OSS reference implementation + paper at ICLR-FL / IEEE Big Data.

-- 22 of 89 --

4.3 Healthcare Analytics (Projects 17-24)
#17. Multimodal Sepsis Early-Warning System using EHR + Vitals + Notes
Difficulty: Research | Startup: 8/10 | Research: 10/10 | Resume: 10/10 | Timeline: 6-7 months.
Problem Statement: Sepsis kills 11M people annually; every hour of delayed antibiotics raises mortality 4-8%. Current
scoring systems (SIRS, qSOFA, MEWS) trigger too late.
Real-World Use Case: ICU early-warning systems for hospital chains (Apollo, Manipal, AIIMS), public-health
surveillance.
Why This Problem Matters: The NEJM-published Epic sepsis model failed external validation in 2021; the field needs
reproducible, multimodal, well-calibrated alternatives.
Existing Solutions: SIRS, qSOFA, MEWS, Epic Deterioration Index, basic LSTM on MIMIC.
Gaps in Existing Solutions: Few models combine numeric vitals + medication events + free-text clinical notes;
calibration drift across hospitals is rarely addressed.
Proposed Solution: Multimodal transformer fusing irregular time-series vitals (mTAN), structured EHR events, and
BioClinicalBERT embeddings of notes, with conformal prediction for risk intervals; tested on MIMIC-IV + eICU.
Dataset Sources: MIMIC-IV, eICU Collaborative Research Database, PhysioNet 2019 Sepsis Challenge.
Technologies: PyTorch, HuggingFace, BioClinicalBERT, mTAN, Conformal Prediction (MAPIE), FHIR connectors.
Data Science Concepts Used: Irregular time-series, multimodal fusion, conformal prediction, distribution shift across
hospitals.
Machine Learning Models: mTAN, Transformer, BioClinicalBERT, gradient-boosted baseline.
Statistical Techniques: AUROC, AUPRC, calibration, lead-time analysis, decision-curve analysis.
Visualization Requirements: Risk-over-time per patient, alert dashboard, calibration plots per hospital.
Research Contribution: Hospital-shift-robust sepsis prediction with conformal intervals.
Industry Relevance: Very high - hospitals, public health.
Expected Outcome: Paper at MLHC / npj Digital Medicine + clinical dashboard.

-- 23 of 89 --

#18. Diabetic Retinopathy Grading with Self-Supervised Vision Transformers
Difficulty: Advanced | Startup: 8/10 | Research: 8/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: India has 100M+ diabetics and severe shortage of retinal specialists; automated DR grading can
scale screening to PHCs but most models drop accuracy on Indian-population data.
Real-World Use Case: DR screening camps, telemedicine, government NPCDCS programme.
Why This Problem Matters: DR is a leading preventable cause of blindness in India; AI grading is now FDA-cleared
abroad and SiHA-being-trialled in India.
Existing Solutions: EyePACS Kaggle solutions, IDx-DR (FDA-cleared), Google Verily ARDA.
Gaps in Existing Solutions: Indian eye images differ in pigmentation and camera quality; few open works use
self-supervised pretraining on Indian-scale unlabelled data; calibration and rejection-option ('refer human') is weak.
Proposed Solution: DINOv2-style self-supervised pretraining on combined EyePACS + IDRiD + APTOS unlabelled
images, fine-tuned for DR grading with selective prediction (defer ambiguous cases to humans).
Dataset Sources: EyePACS, APTOS 2019, IDRiD (Indian), MESSIDOR-2.
Technologies: PyTorch, timm, DINOv2, Streamlit, Gradio.
Data Science Concepts Used: Self-supervised learning, ViT, selective prediction, domain shift, calibration.
Machine Learning Models: ViT, DINOv2, EfficientNet baseline, Selective classifier head.
Statistical Techniques: Quadratic-weighted kappa, AUROC, coverage-vs-risk curves.
Visualization Requirements: Saliency maps (GradCAM), confusion across grades, deferral analysis.
Research Contribution: SSL pretraining for low-resource DR screening; novel selective head.
Industry Relevance: High - global eye-care + Indian rural screening.
Expected Outcome: OSS model + screening app + paper at MIDL / MICCAI workshop.

-- 24 of 89 --

#19. ICU Length-of-Stay and Bed-Demand Forecasting
Difficulty: Advanced | Startup: 8/10 | Research: 7/10 | Resume: 8/10 | Timeline: 5 months.
Problem Statement: Hospitals struggle to forecast ICU bed demand 3-7 days ahead; post-COVID, this is a board-level
concern, especially in tier-2 Indian cities.
Real-World Use Case: Hospital operations, government health departments, insurance pre-auth planning.
Why This Problem Matters: Better LoS forecasts reduce bed-blocking and improve patient throughput; the topic is
under-studied in Indian-context publications.
Existing Solutions: Logistic regression for short-vs-long, Poisson regressions, basic LSTM on MIMIC.
Gaps in Existing Solutions: Few works combine patient-level LoS with hospital-level bed-demand forecasts in one
hierarchical model.
Proposed Solution: Two-level model: patient-level deep survival for LoS, then hierarchical Bayesian aggregation to
ward-level bed demand with prediction intervals.
Dataset Sources: MIMIC-IV, eICU, India HMIS (aggregated), synthetic from a simulator.
Technologies: PyTorch, pycox, PyMC, Streamlit.
Data Science Concepts Used: Survival analysis, hierarchical Bayesian forecasting, operations research.
Machine Learning Models: DeepHit, CoxPH, Bayesian hierarchical Poisson, Prophet baseline.
Statistical Techniques: C-index, MAPE, CRPS, coverage of intervals.
Visualization Requirements: Patient LoS distributions, ward-bed demand fan charts, what-if simulator.
Research Contribution: Hierarchical patient-to-ward LoS modelling.
Industry Relevance: High - hospital ops, public health.
Expected Outcome: OSS toolkit + dashboard + paper at AMIA / JAMIA.

-- 25 of 89 --

#20. Drug-Drug Interaction Prediction via Heterogeneous Graph Networks
Difficulty: Research | Startup: 7/10 | Research: 9/10 | Resume: 8/10 | Timeline: 6 months.
Problem Statement: Polypharmacy patients (elderly, chronic) face dangerous DDIs; clinical decision support has poor
recall on rare combinations.
Real-World Use Case: E-pharmacy (1mg, PharmEasy), hospital CPOE systems, insurance claim review.
Why This Problem Matters: DDI errors cause an estimated 100,000+ deaths per year globally; the molecular-graph +
knowledge-graph fusion is an active 2024-2025 area.
Existing Solutions: DrugBank rule lookups, DeepDDI, MOLGNN.
Gaps in Existing Solutions: Most works either ignore the protein-target knowledge graph or use it without
temporal/clinical context; few benchmarks include rare-event evaluation.
Proposed Solution: Heterogeneous GNN over (drug, target, gene, indication) graph + molecular GNN on SMILES, with
focal loss for rare DDIs.
Dataset Sources: DrugBank, TWOSIDES, SIDER, BioSNAP DDI.
Technologies: PyG, DGL, RDKit, HuggingFace, MLflow.
Data Science Concepts Used: Heterogeneous graphs, molecular embeddings, knowledge graph fusion, class
imbalance.
Machine Learning Models: HeteroGNN, MOLFORMER, GraphSAGE, MLP baseline.
Statistical Techniques: ROC-AUC, PR-AUC, per-rare-class recall.
Visualization Requirements: Drug-interaction subgraph viewer, similarity heatmap.
Research Contribution: Rare-DDI focus + heterogeneous fusion benchmark.
Industry Relevance: High - pharmacy and clinical decision support.
Expected Outcome: OSS library + paper at Bioinformatics / NeurIPS-LMRL workshop.

-- 26 of 89 --

#21. Privacy-Preserving Mental-Health Risk Detection from Behavioural Signals
Difficulty: Research | Startup: 7/10 | Research: 9/10 | Resume: 8/10 | Timeline: 5-6 months.
Problem Statement: Early detection of depression and suicidal ideation from social-media or app usage carries huge
clinical value but enormous privacy risk; current research has weak ethical/privacy framing.
Real-World Use Case: University counselling, employee wellness platforms (YourDOST, Wysa), telemedicine.
Why This Problem Matters: India faces a mental-health crisis with 150M+ people needing intervention; ethical,
privacy-aware tooling is in demand.
Existing Solutions: Reddit-CLPsych, eRisk shared tasks, LSTM classifiers on text, basic BERT fine-tuning.
Gaps in Existing Solutions: Most works ignore federated training, differential privacy, or content de-identification at
training time.
Proposed Solution: Federated transformer fine-tuning on de-identified text with DP-SGD, plus a privacy-utility ablation
on eRisk and CLPsych; clinical-relevance evaluation with prediction intervals.
Dataset Sources: eRisk 2021/22, CLPsych shared task (with ethics approval), synthetic social posts.
Technologies: HuggingFace, Flower, Opacus, MLflow.
Data Science Concepts Used: Federated learning, differential privacy, clinical NLP, ethical AI.
Machine Learning Models: DistilBERT, RoBERTa, FedAvg + DP-SGD.
Statistical Techniques: F1 at low FPR, calibration, DP epsilon, fairness across demographics.
Visualization Requirements: Privacy-vs-utility curve, fairness disparity dashboard.
Research Contribution: DP-FL benchmark in clinical NLP; ethics-first design pattern.
Industry Relevance: Growing - corporate wellness, telemedicine.
Expected Outcome: Paper at MLHC / EMNLP-ClinicalNLP + ethics-framework deliverable.

-- 27 of 89 --

#22. Wearable-Based Cardiac Arrhythmia Detection with Edge ML
Difficulty: Advanced | Startup: 8/10 | Research: 7/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: Cardiac events are episodic; continuous monitoring on consumer wearables (Apple Watch, Fitbit,
boAt) requires low-latency, energy-efficient detection on-device.
Real-World Use Case: Consumer wearables, cardiac rehab clinics, ambulance pre-arrival triage.
Why This Problem Matters: India has 60M+ CVD patients; consumer wearables now have ECG-grade sensors; the
regulatory pathway is clearer post-2024.
Existing Solutions: PhysioNet Challenge winners (CNN-LSTM), Apple AFib detector, AliveCor.
Gaps in Existing Solutions: Few open works combine quantised on-device inference with uncertainty estimation and
personalisation across users.
Proposed Solution: Quantised CNN + temporal-attention model with on-device personalisation (test-time adaptation)
and conformal alerts, deployed on a Raspberry Pi proxy.
Dataset Sources: PhysioNet 2017 / 2020 / 2021, MIT-BIH Arrhythmia, Icentia11k.
Technologies: PyTorch, ONNX, TensorFlow Lite, Streamlit, Raspberry Pi.
Data Science Concepts Used: Edge ML, quantisation, test-time adaptation, conformal prediction.
Machine Learning Models: 1D-CNN, TCN, Transformer-tiny, quantised models.
Statistical Techniques: F1, latency on edge, model size, calibration.
Visualization Requirements: ECG strip viewer with alerts, latency-vs-accuracy Pareto.
Research Contribution: Edge personalisation + conformal alerts.
Industry Relevance: High - wearables, MedTech.
Expected Outcome: Edge demo + paper at IEEE EMBC / MIDL.

-- 28 of 89 --

#23. Personalised Treatment Recommendation using Counterfactual Inference
Difficulty: Research | Startup: 7/10 | Research: 9/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Doctors need to know which treatment works for THIS patient, not average effect; this is the
heterogeneous treatment effect (HTE) problem.
Real-World Use Case: Oncology treatment selection, diabetes regimen choice, depression medication trials.
Why This Problem Matters: Precision medicine is the dominant 2025 paradigm; causal ML on observational EHR is a
hot area.
Existing Solutions: Bayesian additive regression trees, Causal Forest, T-Learner, X-Learner.
Gaps in Existing Solutions: Few works combine deep representation learning with causal estimation on irregular EHR
data; sensitivity analysis to unmeasured confounding is rarely done.
Proposed Solution: Deep representation learning (TARNet, CFR, Dragonnet) on MIMIC-derived treatment cohorts with
E-value sensitivity analysis.
Dataset Sources: MIMIC-IV, IHDP semi-synthetic, ACIC benchmarks.
Technologies: PyTorch, CausalML, EconML, DoWhy.
Data Science Concepts Used: Heterogeneous treatment effects, representation learning, sensitivity analysis.
Machine Learning Models: TARNet, CFR, Dragonnet, Causal Forest baseline.
Statistical Techniques: PEHE, ATE, ATT, E-values.
Visualization Requirements: HTE distributions, treatment-effect by sub-group, sensitivity heatmaps.
Research Contribution: HTE + sensitivity analysis on EHR.
Industry Relevance: High - precision medicine, payer-provider analytics.
Expected Outcome: Paper at MLHC / KDD-Health.

-- 29 of 89 --

#24. Hospital Readmission Risk Stratification with Temporal Embeddings
Difficulty: Advanced | Startup: 8/10 | Research: 7/10 | Resume: 8/10 | Timeline: 4-5 months.
Problem Statement: 30-day readmissions are CMS-penalised in the US and a major cost driver in India; predicting them
well enables targeted post-discharge interventions.
Real-World Use Case: Hospital chains, insurance care-management, government scheme audits (PMJAY).
Why This Problem Matters: A 1% reduction in readmissions saves crores; the topic is well-studied but Indian-context,
multi-hospital generalisation is poor.
Existing Solutions: LACE index, HOSPITAL score, LSTM on MIMIC.
Gaps in Existing Solutions: Limited multi-hospital evaluation, weak fairness audit, no causal layer for intervention
targeting.
Proposed Solution: Temporal transformer over discharge events with multi-hospital training + uplift modelling to identify
which patients benefit from post-discharge calls.
Dataset Sources: MIMIC-IV, eICU, OptumLabs (proxy), Indian HMIS samples.
Technologies: PyTorch, HuggingFace, EconML, MLflow.
Data Science Concepts Used: Temporal embeddings, uplift modelling, fairness.
Machine Learning Models: Transformer, LightGBM, X-Learner uplift.
Statistical Techniques: AUROC, AUPRC, Qini, fairness disparity.
Visualization Requirements: Risk decile lifts, intervention ROI calculator.
Research Contribution: Combining risk + uplift in one pipeline.
Industry Relevance: Very high - payers, providers.
Expected Outcome: Pipeline + dashboard + paper.

-- 30 of 89 --

4.4 Time Series Forecasting (Projects 25-32)
#25. State-Space Foundation Model for Indian Electricity Load
Difficulty: Advanced | Startup: 8/10 | Research: 9/10 | Resume: 9/10 | Timeline: 5-6 months.
Problem Statement: State load dispatch centres need 15-min to day-ahead load forecasts; existing CEA/POSOCO
models are largely classical and miss anomalies (heatwaves, festival spikes).
Real-World Use Case: POSOCO, state load dispatch centres, discoms, renewable IPPs.
Why This Problem Matters: India's grid is rapidly adding renewables and rooftop solar; load forecasting accuracy is
mission-critical for grid stability.
Existing Solutions: ARIMA, Holt-Winters, ANN, LSTM, basic DeepAR.
Gaps in Existing Solutions: No public benchmark on Indian state-level load; little use of foundation models (TimeGPT,
Chronos, Moirai); few works model exogenous weather + holiday signals jointly with probabilistic outputs.
Proposed Solution: Fine-tune Chronos / Moirai on POSOCO-published state load with weather + festival features;
benchmark zero-shot vs fine-tuned vs trained-from-scratch TFT/N-BEATS.
Dataset Sources: POSOCO daily reports, NIWE wind/solar, IMD weather, Indian holiday calendar.
Technologies: HuggingFace, NeuralForecast, GluonTS, Streamlit.
Data Science Concepts Used: Time-series foundation models, zero-shot vs fine-tuned, probabilistic forecasting,
exogenous covariates.
Machine Learning Models: Chronos, Moirai, TimeGPT, TFT, N-BEATSx, Prophet.
Statistical Techniques: MASE, sMAPE, CRPS, calibration.
Visualization Requirements: Forecast fan charts, error decomposition by region/hour, anomaly explorer.
Research Contribution: Open Indian load-forecasting benchmark; foundation model adaptation study.
Industry Relevance: Very high - power sector.
Expected Outcome: Open benchmark + paper at Energy & Buildings / IJEPES / NeurIPS-TSL workshop.

-- 31 of 89 --

#26. Urban Traffic Flow Forecasting using Spatio-Temporal Graph Transformers
Difficulty: Research | Startup: 8/10 | Research: 9/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Traffic on a road network is spatio-temporally coupled; classical models ignore the graph; current
STGNNs are heavy and brittle to sensor failures.
Real-World Use Case: Smart-city traffic management (Bengaluru, Pune, Mumbai), Google Maps / Ola-style ETA, urban
planning.
Why This Problem Matters: Indian smart-city missions and central data lakes (CDL) have released open traffic data; the
area is publishable and tender-ready.
Existing Solutions: DCRNN, STGCN, Graph WaveNet, ASTGCN, PDFormer.
Gaps in Existing Solutions: Many fail under sensor dropouts; few use foundation-model pretraining or test on
Indian-city data.
Proposed Solution: Spatio-temporal graph transformer with masked-sensor pretraining (self-supervised) + missing-data
robust attention; evaluated on PEMS + Bengaluru smart-city data.
Dataset Sources: PEMS-BAY, METR-LA, PEMS04/07/08, Bengaluru Smart City open data, OpenStreetMap.
Technologies: PyG, PyTorch, GluonTS, OSMnx.
Data Science Concepts Used: Spatio-temporal graphs, self-supervised pretraining, masked modelling.
Machine Learning Models: DCRNN, STGCN, Graph WaveNet, ST-GFormer, PDFormer.
Statistical Techniques: MAE, RMSE, MAPE, robustness under masking.
Visualization Requirements: Map overlay of predictions, sensor-failure stress test, error heatmap.
Research Contribution: SSL pretraining for traffic + Indian benchmark.
Industry Relevance: Very high - smart cities, ride-hailing, last-mile delivery.
Expected Outcome: Open benchmark + dashboard + paper at KDD / NeurIPS.

-- 32 of 89 --

#27. Renewable Energy (Solar + Wind) Forecasting with Probabilistic Outputs
Difficulty: Advanced | Startup: 8/10 | Research: 8/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: Solar and wind generation has high variance; grid operators need calibrated probabilistic forecasts
to schedule reserves.
Real-World Use Case: Independent power producers (Adani Green, ReNew), discoms, energy traders.
Why This Problem Matters: India committed 500GW non-fossil by 2030; probabilistic renewable forecasting underpins
grid stability and bidding.
Existing Solutions: ECMWF NWP downscaling, basic LSTM, DeepAR, Lasso-on-NWP.
Gaps in Existing Solutions: Few works produce well-calibrated quantile forecasts across multiple horizons with
site-level data; ramp-event detection is weak.
Proposed Solution: Multi-horizon quantile transformer combining numerical weather prediction features with site
SCADA, plus a ramp-event detector head.
Dataset Sources: NREL Solar Power Data, GEFCom2014, Indian solar/wind tenders (open).
Technologies: PyTorch, NeuralForecast, ERA5 climate data, MLflow.
Data Science Concepts Used: Probabilistic forecasting, NWP downscaling, ramp-event detection.
Machine Learning Models: TFT, NHITS, Quantile Regression Forests baseline.
Statistical Techniques: Pinball loss, CRPS, reliability diagram, ramp-event F1.
Visualization Requirements: Fan charts, ramp alerts, calibration plots.
Research Contribution: Ramp-event head + calibration study.
Industry Relevance: Very high - renewables and grid ops.
Expected Outcome: OSS toolkit + paper at IEEE Trans. Sustainable Energy.

-- 33 of 89 --

#28. Multivariate Stock Volatility Forecasting with Regime Switching
Difficulty: Research | Startup: 7/10 | Research: 8/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: Volatility clusters and regime-switches; classical GARCH ignores cross-asset and macro effects.
Real-World Use Case: Risk desks, options market-makers, robo-advisors, NSE/BSE risk management.
Why This Problem Matters: Option pricing and margining rely on volatility forecasts; volatility-of-volatility surfaces are
now traded on NSE.
Existing Solutions: GARCH, HAR-RV, multivariate GARCH (DCC), basic LSTM.
Gaps in Existing Solutions: Few works fuse macro + cross-asset + deep models with regime detection; transparent
attribution is missing.
Proposed Solution: Hybrid HMM regime + multi-task LSTM/Transformer over NIFTY-100 volatilities and macro factors,
with SHAP attribution per regime.
Dataset Sources: NSE Bhavcopy, Yahoo Finance, FRED macro, Oxford-Man realized library.
Technologies: PyTorch, arch (Python), MLflow.
Data Science Concepts Used: Volatility modelling, regime switching, multi-task learning, attribution.
Machine Learning Models: HAR-RV baseline, DCC-GARCH, HMM + Transformer, N-BEATS.
Statistical Techniques: QLIKE, MSE on realised vol, calibration of VaR.
Visualization Requirements: Regime overlay, vol surface forecast, attribution heatmaps.
Research Contribution: Regime + deep + attribution combination.
Industry Relevance: High - risk desks, derivatives.
Expected Outcome: Paper at ICAIF + open replication.

-- 34 of 89 --

#29. Hyperlocal Weather Nowcasting using Radar + Satellite Fusion
Difficulty: Research | Startup: 7/10 | Research: 10/10 | Resume: 10/10 | Timeline: 6-7 months.
Problem Statement: 0-3 hour rainfall nowcasting is critical for cities (urban flooding), aviation, and farming, but spatial
resolution and lead-time trade off badly.
Real-World Use Case: IMD, Skymet, Aviation MET, urban flood early warning (Mumbai, Chennai).
Why This Problem Matters: Climate change is making short-term events more extreme; Google's MetNet and
DeepMind's GraphCast / GenCast show ML is competitive with NWP.
Existing Solutions: Optical flow (TREC), persistence, PySTEPS, MetNet-2.
Gaps in Existing Solutions: Few works on Indian radar/satellite, limited diffusion-model nowcasting in the open
literature outside DeepMind.
Proposed Solution: Latent diffusion model (Nowcast-Diff style) trained on INSAT-3D + Indian Doppler radar with
optical-flow baselines.
Dataset Sources: IMD DWR samples, MOSDAC INSAT data, SEVIR (US, for pretraining).
Technologies: PyTorch, einops, xarray, Streamlit.
Data Science Concepts Used: Diffusion models, spatio-temporal generative modelling.
Machine Learning Models: MetNet-2 style ConvLSTM, Latent diffusion, PySTEPS baseline.
Statistical Techniques: CSI at thresholds, FSS, CRPS over pixel ensembles.
Visualization Requirements: Nowcast loops, ensemble spread, flood-risk map.
Research Contribution: Indian nowcasting benchmark with diffusion models.
Industry Relevance: High - aviation, agritech, smart cities.
Expected Outcome: Paper at NeurIPS-Climate / AAAI / EGU.

-- 35 of 89 --

#30. Cold-Start SKU Demand Forecasting with Time-Series Foundation Models
Difficulty: Advanced | Startup: 8/10 | Research: 8/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: New SKUs have no history; classical forecasting fails; embedding-based transfer is the open
research direction.
Real-World Use Case: Fashion (Myntra, Ajio), Q-commerce, electronics launches.
Why This Problem Matters: Fashion sees 30%+ SKUs new each season; cold-start forecasting alone can lift margins
5-8%.
Existing Solutions: Look-alike SKU averaging, hierarchical decomposition, basic transfer learning, DeepAR with
embeddings.
Gaps in Existing Solutions: Foundation models (TimeGPT, Chronos, Moirai, Lag-Llama) are 2024-2025 and underused
on cold-start retail.
Proposed Solution: Fine-tune Chronos on a base SKU pool + attribute-conditioned embeddings (image + description)
for cold-start, with a Bayesian shrinkage layer.
Dataset Sources: M5, Corporacion Favorita, Fashion-MNIST images + synthetic descriptions.
Technologies: HuggingFace, NeuralForecast, sentence-transformers, CLIP.
Data Science Concepts Used: Foundation models, cold-start, multimodal embeddings, Bayesian shrinkage.
Machine Learning Models: Chronos, Moirai, Lag-Llama, DeepAR.
Statistical Techniques: WAPE, MASE for new-SKU subset, calibration.
Visualization Requirements: Cold-start lift curve, embedding-space neighbours.
Research Contribution: Multimodal cold-start with foundation models.
Industry Relevance: Very high - retail, fashion.
Expected Outcome: OSS extension + paper at KDD-ADS / RecSys.

-- 36 of 89 --

#31. Air Quality Index Forecasting using Sensor Fusion + Satellite
Difficulty: Advanced | Startup: 8/10 | Research: 8/10 | Resume: 8/10 | Timeline: 5 months.
Problem Statement: India has the world's worst air quality; AQI forecasting at neighbourhood scale lets schools,
hospitals, and individuals plan.
Real-World Use Case: CPCB, state pollution boards, schools, IoT consumer devices (Atmos, Aqi.in).
Why This Problem Matters: Air quality is a public-health emergency; the topic is high-impact and publishable.
Existing Solutions: CPCB CAQI, basic LSTM, Random Forests on station data.
Gaps in Existing Solutions: Few works fuse low-cost IoT sensors with satellite AOD (MODIS, Sentinel-5P) and
weather, and most do not produce probabilistic forecasts.
Proposed Solution: Graph spatio-temporal model on CPCB station network + low-cost sensors + Sentinel-5P AOD +
meteorology, with quantile outputs.
Dataset Sources: CPCB CAAQMS, OpenAQ, Sentinel-5P (Copernicus), MODIS, IMD.
Technologies: PyG, xarray, Google Earth Engine, Streamlit.
Data Science Concepts Used: Spatio-temporal graphs, multimodal fusion, calibration.
Machine Learning Models: STGCN, Graph WaveNet, LightGBM baseline.
Statistical Techniques: MAE, RMSE, CRPS, threshold-exceedance F1.
Visualization Requirements: City heatmaps, station forecasts, exceedance alerts.
Research Contribution: Multimodal AQI benchmark for Indian cities.
Industry Relevance: High - public health, smart cities, IoT.
Expected Outcome: OSS dashboard + paper at IEEE IoT-J / Atmospheric Environment.
#32. Crop Yield Forecasting from Satellite + Climate Data
Difficulty: Advanced | Startup: 8/10 | Research: 9/10 | Resume: 9/10 | Timeline: 5-6 months.
Problem Statement: Crop yield forecasting at district level is critical for procurement (FCI), insurance (PMFBY), and
agritech, but ground-truth is sparse.
Real-World Use Case: Government procurement, crop insurance, agritech (DeHaat, Ninjacart, BharatAgri).
Why This Problem Matters: Agriculture is 18% of Indian GDP; data-driven yield prediction is a top priority of MoA.
Existing Solutions: MODIS NDVI regression, simple CNN on Landsat, classical agronomic models (DSSAT).
Gaps in Existing Solutions: Few works combine multi-source remote sensing (Sentinel-1 SAR + Sentinel-2 optical +
Landsat) with weather and use modern Vision-Time Transformers.
Proposed Solution: Multi-sensor Vision Transformer + LSTM over the growing season for district-level yield with
uncertainty.
Dataset Sources: MoSPI yield data, FAO, ICRISAT, Sentinel-1/2, Landsat, ERA5.
Technologies: Google Earth Engine, PyTorch, xarray, GeoPandas.
Data Science Concepts Used: Remote sensing, multi-modal time series, transfer learning.
Machine Learning Models: ViT + LSTM, ConvLSTM baseline, random forest baseline.
Statistical Techniques: RMSE, R^2, MAPE by district.
Visualization Requirements: District yield maps, growing-season time-lapse, error map.
Research Contribution: Indian multi-sensor crop-yield benchmark.
Industry Relevance: Very high - agri, insurance, government.
Expected Outcome: Open benchmark + dashboard + paper at Remote Sensing of Environment.

-- 37 of 89 --

4.5 Social Media & Consumer Analytics (Projects 33-38)
#33. Cross-Platform Viral Trend Prediction
Difficulty: Advanced | Startup: 8/10 | Research: 7/10 | Resume: 8/10 | Timeline: 4-5 months.
Problem Statement: Trends originate on one platform (e.g., Twitter/X) and migrate to YouTube, Instagram, and
ShareChat with platform-specific lag; predicting virality early is valuable to marketers and newsrooms.
Real-World Use Case: Marketing agencies, OTT promotion, news verification, political analytics (with care).
Why This Problem Matters: Trend-prediction tools (Tubular, Talkwalker) charge enterprise prices; an open, multilingual,
Indian-context tool would have product-market fit.
Existing Solutions: Time-series of mention counts, Hawkes processes, basic embedding clustering.
Gaps in Existing Solutions: Few open works use cross-platform diffusion models or LLM-based topic linking; Indian
regional languages are under-served.
Proposed Solution: Multi-platform Hawkes + Transformer hybrid with LLM-based topic linking across English, Hindi,
Marathi, Tamil; forecast horizon = 6-24 hours.
Dataset Sources: Reddit Pushshift, Twitter/X API (free tier), YouTube API, ShareChat scraped (with care).
Technologies: HuggingFace, IndicBERT, Tick (Hawkes), PyTorch.
Data Science Concepts Used: Point processes, multilingual NLP, diffusion modelling.
Machine Learning Models: Multivariate Hawkes, Transformer, IndicBERT for topic linking.
Statistical Techniques: Brier score, time-to-peak prediction error.
Visualization Requirements: Cross-platform trajectory plots, regional language heatmap.
Research Contribution: Multilingual Indian trend benchmark.
Industry Relevance: High - marketing, newsrooms.
Expected Outcome: OSS tool + paper at WebSci / WSDM.

-- 38 of 89 --

#34. Multimodal Misinformation Detection in Indian Languages
Difficulty: Research | Startup: 8/10 | Research: 9/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: WhatsApp-driven misinformation in Indian languages is a major public-safety issue; English-only
fact-checking models fail on Hindi, Marathi, Bengali, Tamil, Telugu, etc.
Real-World Use Case: Fact-check organisations (BoomLive, Alt News), platforms, election commissions.
Why This Problem Matters: Election cycles intensify misinformation; multilingual multimodal models are an open
research frontier.
Existing Solutions: MuRIL, IndicBERT, FakeNewsNet, basic image+text classifiers.
Gaps in Existing Solutions: Few works do multimodal (text + image + meme) misinformation classification in Indian
languages with claim retrieval; calibration is poor.
Proposed Solution: Multimodal model (IndicBERT + CLIP) with claim retrieval from a fact-check database, evaluated on
FACT-INDIA + custom annotated corpus.
Dataset Sources: IFCN-affiliated checks (BoomLive, Alt News, Vishvas), FACTIFY, MuMiN.
Technologies: HuggingFace, MuRIL, CLIP, FAISS.
Data Science Concepts Used: Multimodal, multilingual NLP, retrieval-augmented classification.
Machine Learning Models: MuRIL, IndicBERT, CLIP, cross-encoder reranker.
Statistical Techniques: F1, calibration, language-wise accuracy.
Visualization Requirements: Claim-evidence linker UI, per-language breakdown.
Research Contribution: Indian multilingual multimodal benchmark.
Industry Relevance: High - platforms, civic tech.
Expected Outcome: Open benchmark + paper at ACL / EMNLP.

-- 39 of 89 --

#35. Influencer Authenticity & Fake Engagement Detection
Difficulty: Advanced | Startup: 9/10 | Research: 6/10 | Resume: 8/10 | Timeline: 4 months.
Problem Statement: Brands waste 15-30% of influencer budgets on accounts with bought followers or engagement
pods; current third-party tools have weak open methodology.
Real-World Use Case: Brand marketing teams, influencer-marketing platforms (Qoruz, Plixxo), ad agencies.
Why This Problem Matters: Influencer marketing is a Rs 3000+ crore Indian market; authenticity is a multi-crore
problem.
Existing Solutions: Follower growth heuristics, simple anomaly detection on engagement ratios, HypeAuditor.
Gaps in Existing Solutions: Few open works model coordinated inauthentic behaviour (CIB) via graph methods;
calibration and explainability are weak.
Proposed Solution: Graph-based CIB detection on follower/engagement graph + temporal features + LLM analysis of
comment authenticity.
Dataset Sources: Instagram scraped (with terms), public CIB datasets, IRA Twitter data.
Technologies: PyG, HuggingFace, Spark GraphFrames.
Data Science Concepts Used: Graph anomaly detection, coordinated inauthentic behaviour.
Machine Learning Models: GraphSAGE, GAE, DeepWalk + LightGBM, LLM-based comment classifier.
Statistical Techniques: PR-AUC, manual-annotation precision-at-k.
Visualization Requirements: Suspicious cluster explorer, brand ROI calculator.
Research Contribution: CIB benchmark + scoring tool.
Industry Relevance: High - marketing platforms.
Expected Outcome: SaaS prototype + paper at WebSci.

-- 40 of 89 --

#36. Real-Time Brand Sentiment & Crisis Detection
Difficulty: Advanced | Startup: 9/10 | Research: 6/10 | Resume: 8/10 | Timeline: 4 months.
Problem Statement: Brand crises break out within hours on social media; manual monitoring is reactive. Multilingual,
sarcasm-aware, real-time crisis detection is underserved.
Real-World Use Case: Comms teams at large consumer brands, government PR, crisis-comms agencies.
Why This Problem Matters: Each unmitigated crisis day can cost crores in lost goodwill; subscription tools (Sprinklr,
Meltwater) are enterprise-priced.
Existing Solutions: Sprinklr, Brandwatch, basic VADER + keyword alerts.
Gaps in Existing Solutions: Sarcasm and code-mixed Hindi-English (Hinglish) trip current tooling; few open works do
anomaly detection on sentiment time-series with explainable triggers.
Proposed Solution: Streaming pipeline: MuRIL/IndicBERT sentiment + sarcasm head + anomaly detection on the
sentiment-volume curve, with LLM-generated crisis briefs.
Dataset Sources: Twitter/X firehose samples, Reddit, scraped news with care, GLUECoS for code-mix.
Technologies: HuggingFace, Kafka, FastAPI, Streamlit.
Data Science Concepts Used: Streaming NLP, code-mixed processing, anomaly detection, LLM summarisation.
Machine Learning Models: MuRIL, IndicBERT, sarcasm classifier, anomaly detector (Twitter ADTK / Prophet).
Statistical Techniques: F1 on sentiment + sarcasm, alert precision/recall.
Visualization Requirements: Live sentiment dashboard, alert feed with AI briefs.
Research Contribution: Code-mix sentiment + anomaly fusion.
Industry Relevance: High - comms, PR.
Expected Outcome: SaaS demo + paper at ACL-Industry / EMNLP-Industry.

-- 41 of 89 --

#37. Consumer Intent Mining from Voice + Text in E-Commerce
Difficulty: Advanced | Startup: 8/10 | Research: 7/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: Voice search and Hinglish queries (e.g., on Flipkart, Meesho) carry strong purchase intent but are
poorly understood by traditional search ranking.
Real-World Use Case: E-commerce search teams, conversational commerce, voice assistants.
Why This Problem Matters: Voice + vernacular search is the next growth frontier for Bharat; intent mining is a
high-leverage product lever.
Existing Solutions: BM25 + LTR, query2vec, basic intent classifiers.
Gaps in Existing Solutions: Few open works handle Hinglish + voice (ASR errors) + intent jointly with vernacular
embeddings.
Proposed Solution: ASR (IndicWav2Vec) + intent classification (MuRIL) + query rewriting + re-ranking on a synthetic
commerce corpus.
Dataset Sources: Amazon ESCI, ShARC, FLORES, IndicNLP corpora, synthetic Hinglish queries.
Technologies: HuggingFace, IndicWav2Vec, FAISS, Pyserini.
Data Science Concepts Used: ASR, multilingual NLP, query rewriting, learning-to-rank.
Machine Learning Models: IndicWav2Vec, MuRIL, BGE re-ranker, cross-encoder.
Statistical Techniques: NDCG, MRR, intent F1, ASR WER.
Visualization Requirements: Query-rewrite explorer, intent funnel.
Research Contribution: Hinglish voice-search intent benchmark.
Industry Relevance: Very high - Indian e-commerce.
Expected Outcome: Open dataset + paper at SIGIR / ECIR.

-- 42 of 89 --

#38. Aspect-Based Review Summarisation with LLM Distillation
Difficulty: Advanced | Startup: 8/10 | Research: 7/10 | Resume: 8/10 | Timeline: 4 months.
Problem Statement: Customers and merchants want aspect-level summaries (battery, build, delivery) of hundreds of
reviews; LLMs do this well but are too costly for per-product nightly runs.
Real-World Use Case: E-commerce listing pages, hotel/travel review pages (MMT, Yatra), seller dashboards.
Why This Problem Matters: Aspect-based summaries lift conversion 8-12% (Booking, Amazon ablation studies);
distilled models cut cost 10-50x.
Existing Solutions: ABSA pipelines, T5/BART summarisers, GPT-4 zero-shot.
Gaps in Existing Solutions: Few open works distil LLM behaviour into small, multilingual ABSA models with faithfulness
audits.
Proposed Solution: Knowledge distillation from a large LLM teacher into a small multilingual student (mT5-small) for
aspect-based summarisation, with hallucination/faithfulness benchmark.
Dataset Sources: Amazon Reviews, Yelp, IMDB, IndicSentiment.
Technologies: HuggingFace, Distil-T5, FactCC, FaithScore.
Data Science Concepts Used: Knowledge distillation, ABSA, faithfulness evaluation.
Machine Learning Models: GPT-4 teacher (logged), mT5-small student, BART baseline.
Statistical Techniques: ROUGE, BERTScore, FactCC, human eval.
Visualization Requirements: Aspect rollups per product, faithfulness heatmap.
Research Contribution: Distillation for ABSA + faithfulness benchmark.
Industry Relevance: High - e-commerce, travel.
Expected Outcome: OSS distilled model + paper at EMNLP-Industry.

-- 43 of 89 --

4.6 Supply Chain & Logistics Analytics (Projects 39-44)
#39. Last-Mile Delivery Route Optimisation with Stochastic ETAs
Difficulty: Research | Startup: 9/10 | Research: 8/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Indian urban delivery routes face stochastic traffic, building access uncertainty, and
reverse-logistics; classical VRP solvers ignore stochasticity and learnt heuristics.
Real-World Use Case: Q-commerce (Zepto, Instamart), food delivery (Zomato, Swiggy), 3PL (Delhivery, XpressBees).
Why This Problem Matters: Last-mile is 50%+ of total delivery cost; even 5% routing efficiency unlocks crores in
margin.
Existing Solutions: OR-Tools VRP, Google OptaPlanner, simple Clarke-Wright heuristics, Pointer Networks.
Gaps in Existing Solutions: Learnt VRP solvers (POMO, AM, NeuOpt) are 2022-2024 and underused on Indian urban
data with real ETA distributions.
Proposed Solution: Learnt attention-based VRP solver (POMO / AM) with stochastic ETA distributions, evaluated on
synthetic Indian-city instances and a real-world deliverer dataset if accessible.
Dataset Sources: CVRPLib, OpenStreetMap, OSRM ETA distributions, Indian city graphs.
Technologies: PyTorch, OR-Tools, OSRM, GraphSAGE.
Data Science Concepts Used: Learnt combinatorial optimisation, stochastic VRP, deep RL for routing.
Machine Learning Models: POMO, Attention Model, Clarke-Wright baseline.
Statistical Techniques: Cost gap vs OR-Tools, runtime, robustness to ETA noise.
Visualization Requirements: Route visualiser, cost-vs-time Pareto.
Research Contribution: Learnt-solver benchmark on Indian-city stochastic VRP.
Industry Relevance: Very high - logistics, Q-commerce.
Expected Outcome: OSS solver + paper at NeurIPS-OPT / INFORMS.

-- 44 of 89 --

#40. Multi-Echelon Inventory Optimisation with Deep RL
Difficulty: Research | Startup: 8/10 | Research: 8/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Multi-echelon inventory (warehouse-DC-store) is NP-hard; classical (s,S) policies under-perform
when demand is non-stationary.
Real-World Use Case: Retail chains, FMCG distributors, pharma distribution.
Why This Problem Matters: Inventory holds Rs 10-15 lakh crore of working capital in Indian retail/FMCG; small policy
gains are huge.
Existing Solutions: (s,S), base-stock, MRP, MEIO commercial tools (Llamasoft).
Gaps in Existing Solutions: Few open works train multi-agent RL on a realistic 3-echelon simulator with lead-time
uncertainty and lost-sales.
Proposed Solution: Multi-agent PPO over a 3-echelon network simulator, compared with (s,S), with sensitivity to
lead-time and demand uncertainty.
Dataset Sources: Synthetic from a calibrated simulator + Walmart M5 demand backbone.
Technologies: RLlib, PyTorch, SimPy.
Data Science Concepts Used: Multi-agent RL, inventory theory, simulation-based optimisation.
Machine Learning Models: MAPPO, IPPO, (s,S) baseline.
Statistical Techniques: Service level, holding cost, total cost, robustness curves.
Visualization Requirements: Echelon-flow Sankey, cost decomposition.
Research Contribution: Open MEIO benchmark for RL.
Industry Relevance: Very high - retail, FMCG, pharma.
Expected Outcome: Open simulator + paper at IJPR / NeurIPS-RL workshop.

-- 45 of 89 --

#41. Supply Chain Disruption Prediction from News + Shipping Data
Difficulty: Advanced | Startup: 9/10 | Research: 7/10 | Resume: 8/10 | Timeline: 5-6 months.
Problem Statement: Disruptions (port strikes, geopolitical events, factory fires) ripple through supply chains; predicting
impact early helps reroute inventory.
Real-World Use Case: Procurement teams at electronics, auto, pharma; supply-chain risk platforms (Resilinc,
Everstream).
Why This Problem Matters: Post-COVID, supply-chain risk became a board topic; the area is publishable and
procurement-funded.
Existing Solutions: GDELT-based event detection, rule-based news classifiers, manual analyst review.
Gaps in Existing Solutions: Few open works integrate news LLMs + AIS shipping data + a supplier knowledge graph to
forecast SKU-level impact.
Proposed Solution: LLM-based event extraction from news (with classification) + AIS shipping data + supplier KG;
impact propagation via GNN.
Dataset Sources: GDELT, AIS public feeds (Marine Traffic), Common Crawl news, ImportGenius-style trade data.
Technologies: HuggingFace, AIS Python, PyG, Neo4j.
Data Science Concepts Used: Event extraction, knowledge graphs, propagation models.
Machine Learning Models: GPT-based event extractor, GNN propagation model.
Statistical Techniques: Lead-time vs impact precision, exec-survey evaluation.
Visualization Requirements: World event map + ripple-effect viewer, supplier risk dashboard.
Research Contribution: Open SC-risk benchmark.
Industry Relevance: Very high - large manufacturers.
Expected Outcome: SaaS demo + paper at KDD-ADS.

-- 46 of 89 --

#42. Warehouse Slotting Optimisation using Genetic Algorithms + ML
Difficulty: Advanced | Startup: 7/10 | Research: 6/10 | Resume: 7/10 | Timeline: 4 months.
Problem Statement: Slotting (which SKU on which shelf) impacts pick-time by 20-40%; manual rules cannot keep up
with product mix changes.
Real-World Use Case: Modern warehouses (Flipkart, Amazon, Delhivery), 3PL, Q-commerce dark stores.
Why This Problem Matters: Pick-time is the largest warehouse opex; even modest gains compound.
Existing Solutions: ABC analysis, COI heuristic, manual slotting.
Gaps in Existing Solutions: Few open works combine learnt SKU-affinity models with metaheuristic slotting under
throughput and ergonomic constraints.
Proposed Solution: GNN-based SKU affinity + NSGA-III slotting under shelf, weight, and ergonomic constraints,
evaluated in a Wave-pick simulator.
Dataset Sources: Synthetic warehouse + Instacart co-purchase as affinity proxy.
Technologies: PyG, pymoo, SimPy.
Data Science Concepts Used: Combinatorial optimisation, simulation, multi-objective.
Machine Learning Models: GNN affinity, NSGA-III, COI baseline.
Statistical Techniques: Average pick distance, throughput, ergonomic score.
Visualization Requirements: Warehouse heatmap before/after, pareto front.
Research Contribution: Open slotting benchmark.
Industry Relevance: High - warehousing.
Expected Outcome: OSS optimiser + paper at IISE Transactions.

-- 47 of 89 --

#43. Cold Chain Pharma Logistics Monitoring with IoT + Anomaly Detection
Difficulty: Advanced | Startup: 8/10 | Research: 6/10 | Resume: 7/10 | Timeline: 4 months.
Problem Statement: Vaccines and biologics need 2-8 deg C; excursions ruin entire shipments. IoT sensors generate
huge data but anomaly detection at scale is hard.
Real-World Use Case: Pharma logistics (Snowman, Coldex), vaccine distribution (CoWIN-era), eCom delivery of
medicines.
Why This Problem Matters: A single failed shipment can cost crores; regulatory pressure (CDSCO) on cold-chain is
rising.
Existing Solutions: Threshold alerts, rule engines.
Gaps in Existing Solutions: Threshold alerts produce alert fatigue; few works do drift-aware anomaly detection with
root-cause attribution.
Proposed Solution: Autoencoder + isolation forest hybrid with drift detection (River) and root-cause attribution via
SHAP; deployed on a Pi/edge gateway.
Dataset Sources: Public IoT sensor datasets, synthetic cold-chain simulator.
Technologies: River, PyTorch, scikit-learn, Streamlit.
Data Science Concepts Used: Streaming anomaly detection, drift detection, root-cause.
Machine Learning Models: Autoencoder, Isolation Forest, Half-Space Trees.
Statistical Techniques: Precision/recall, alert volume reduction.
Visualization Requirements: Shipment timeline, anomaly heatmap, RCA panels.
Research Contribution: Edge anomaly + drift in cold chain.
Industry Relevance: High - pharma logistics.
Expected Outcome: Edge demo + dashboard + workshop paper.

-- 48 of 89 --

#44. Port Congestion & Container Dwell-Time Forecasting
Difficulty: Advanced | Startup: 7/10 | Research: 7/10 | Resume: 8/10 | Timeline: 5 months.
Problem Statement: Indian ports (JNPT, Mundra, Chennai) face congestion driving demurrage; ETA prediction for
containers is poor.
Real-World Use Case: Exporters, freight forwarders, port authorities.
Why This Problem Matters: Each day of demurrage costs $200-500 per container; this is a publishable +
commerce-relevant problem.
Existing Solutions: Industry rules of thumb, simple regressions on AIS data.
Gaps in Existing Solutions: Few open works do graph-based congestion forecasting with AIS + port-call data + macro
signals.
Proposed Solution: Graph-temporal model on port-network with AIS, vessel size, weather, and macro trade data;
outputs dwell-time and congestion index.
Dataset Sources: AIS data (MarineTraffic, AIS Hub), UN Global Platform, Indian Ports Association.
Technologies: PyG, xarray, Streamlit.
Data Science Concepts Used: Spatio-temporal graphs, multi-source fusion.
Machine Learning Models: STGNN, Graph WaveNet, LightGBM baseline.
Statistical Techniques: MAE on dwell-time, congestion-level F1.
Visualization Requirements: Port world map, congestion forecast charts.
Research Contribution: Open port-congestion benchmark.
Industry Relevance: High - shipping.
Expected Outcome: OSS toolkit + paper at Transportation Research Part E.

-- 49 of 89 --

4.7 Government & Smart City Analytics (Projects 45-50)
#45. Predictive Crime Hotspot Modeling with Bias Auditing
Difficulty: Research | Startup: 5/10 | Research: 9/10 | Resume: 8/10 | Timeline: 5 months.
Problem Statement: Predictive policing is controversial: PredPol-style models reinforce historical bias; an academically
rigorous version with fairness audit is publishable and impactful.
Real-World Use Case: State police data units, urban planning, community safety NGOs.
Why This Problem Matters: Indian urban policing is data-rich (NCRB, Dial-100) and the topic intersects ML, fairness,
and policy.
Existing Solutions: Self-exciting point processes (Hawkes, Mohler), PredPol, KDE hotspots.
Gaps in Existing Solutions: Most open works ignore fairness audits or skip the demographic-confounding analysis.
Proposed Solution: Spatio-temporal Hawkes + GNN with explicit fairness audit (Aequitas) across socio-economic
strata; counterfactual demographic-shift analysis.
Dataset Sources: Chicago Crime, NYC Crime, Indian NCRB Open Data, OpenStreetMap.
Technologies: Tick (Hawkes), PyG, Aequitas, GeoPandas.
Data Science Concepts Used: Point processes, spatial statistics, algorithmic fairness, ethical ML.
Machine Learning Models: STHawkes, GNN, KDE baseline.
Statistical Techniques: PAI (Predictive Accuracy Index), fairness disparity.
Visualization Requirements: City heatmaps, fairness disparity dashboard, counterfactual maps.
Research Contribution: Fairness audit framework + benchmark.
Industry Relevance: Moderate - public sector, NGOs.
Expected Outcome: Paper at FAccT / KDD-Social Good.

-- 50 of 89 --

#46. Real-Time Air Pollution Source Apportionment
Difficulty: Research | Startup: 5/10 | Research: 9/10 | Resume: 8/10 | Timeline: 5-6 months.
Problem Statement: Knowing how much PM2.5 in a city comes from vehicles vs industry vs crop burning is essential for
policy; classical receptor modelling (PMF) is offline.
Real-World Use Case: State pollution boards, urban planning, judicial bodies (NGT), public-health research.
Why This Problem Matters: Indian air pollution is a top-10 mortality driver; source apportionment guides crore-level
policy.
Existing Solutions: PMF, CMB, basic CTM (chemical transport models).
Gaps in Existing Solutions: Few open works do real-time source apportionment with ML + transport-model assist.
Proposed Solution: Hybrid ML + CTM (FLEXPART) backward-trajectory model with real-time updating, on top of CPCB

- Sentinel-5P data.
  Dataset Sources: CPCB, Sentinel-5P, FLEXPART, NOAA HYSPLIT.
  Technologies: xarray, FLEXPART, scikit-learn, Streamlit.
  Data Science Concepts Used: Inverse modelling, source-receptor analysis, hybrid ML/physics.
  Machine Learning Models: Non-negative matrix factorisation, NN-augmented PMF.
  Statistical Techniques: Source-contribution RMSE, intervention simulator outputs.
  Visualization Requirements: Source pie per city, trajectory map, policy simulator.
  Research Contribution: Real-time apportionment benchmark.
  Industry Relevance: Moderate-high - public-sector, NGO, research.
  Expected Outcome: Paper at Environmental Science & Technology.

-- 51 of 89 --

#47. Flood Risk Prediction using Hydrological + Satellite Data
Difficulty: Research | Startup: 7/10 | Research: 9/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Urban + riverine floods (Chennai, Mumbai, Patna, Assam) cause massive losses; CWC models are
coarse and lag real-time.
Real-World Use Case: State disaster management, urban planning, parametric insurance.
Why This Problem Matters: Climate change is intensifying flood frequency; ML-based nowcasting is a hot research and
policy area.
Existing Solutions: HEC-RAS hydrological models, basic regression, Google Flood Forecasting.
Gaps in Existing Solutions: Few open works combine ML + physics-informed neural networks (PINNs) + satellite SAR
on Indian basins.
Proposed Solution: PINN + ConvLSTM on Sentinel-1 SAR + IMD rainfall + DEM, evaluated on Brahmaputra and
Krishna basins.
Dataset Sources: Sentinel-1 SAR, IMD rainfall, SRTM DEM, CWC discharge data.
Technologies: PyTorch, xarray, Google Earth Engine.
Data Science Concepts Used: Physics-informed neural networks, ML for climate.
Machine Learning Models: PINN, ConvLSTM, U-Net for flood mapping.
Statistical Techniques: CSI, ROC for flood maps, lead-time analysis.
Visualization Requirements: Flood-extent maps, risk-zone overlays.
Research Contribution: PINN benchmark on Indian basins.
Industry Relevance: High - disaster mgmt, insurance.
Expected Outcome: Paper at NeurIPS-Climate / Nature Comm. Earth & Env.

-- 52 of 89 --

#48. Smart Waste Collection Route Optimisation with IoT Bin Data
Difficulty: Advanced | Startup: 7/10 | Research: 6/10 | Resume: 7/10 | Timeline: 4 months.
Problem Statement: Municipalities run fixed waste-collection routes; sensor-equipped bins enable dynamic routing but
few cities use the data.
Real-World Use Case: ULBs (municipal bodies), waste-tech startups (Recykal, Saahas Zero Waste).
Why This Problem Matters: SBM (Swachh Bharat Mission) funds smart-bin pilots; the area has procurement and
publication potential.
Existing Solutions: Static routes, basic VRP with full-bin heuristics.
Gaps in Existing Solutions: Few open works combine bin-fill prediction + VRP under uncertainty + fairness across
wards.
Proposed Solution: LSTM bin-fill forecast + stochastic VRP under uncertainty, with ward-level fairness constraints.
Dataset Sources: OpenSensor public datasets, synthetic bin-fill simulator, OSM for routing.
Technologies: PyTorch, OR-Tools, OSRM.
Data Science Concepts Used: Forecast-then-optimise, fairness constraints, stochastic VRP.
Machine Learning Models: LSTM, OR-Tools VRP, learnt heuristics.
Statistical Techniques: Bin-fill MAPE, route cost, overflow events, fairness gap.
Visualization Requirements: City map with route animations, overflow heatmap.
Research Contribution: Open smart-waste benchmark.
Industry Relevance: Moderate - munis, waste-tech.
Expected Outcome: OSS toolkit + paper at IEEE IoT-J.
#49. Citizen Grievance Triage via NLP + Network Analysis
Difficulty: Advanced | Startup: 7/10 | Research: 6/10 | Resume: 8/10 | Timeline: 4 months.
Problem Statement: Platforms like CPGRAMS, MyGov, and state grievance portals receive lakhs of complaints; manual
triage is slow; duplicates clog the system.
Real-World Use Case: Central and state government grievance redressal cells.
Why This Problem Matters: Better triage improves citizen trust and government service quality at near-zero cost.
Existing Solutions: Keyword routing, simple ticket classifiers.
Gaps in Existing Solutions: Few open works do multilingual + multimodal triage with duplicate clustering and SLA-risk
prediction.
Proposed Solution: Multilingual transformer + clustering for duplicate detection + LightGBM SLA-risk model, on
CPGRAMS-style data.
Dataset Sources: CPGRAMS sample, MyGov scraped, MuRIL training corpora.
Technologies: HuggingFace, FAISS, scikit-learn, Streamlit.
Data Science Concepts Used: Multilingual NLP, near-duplicate detection, multi-label classification.
Machine Learning Models: MuRIL, sentence-transformers, LightGBM.
Statistical Techniques: Top-k routing accuracy, dedup precision, SLA AUC.
Visualization Requirements: Grievance map, dedup explorer, SLA-risk alerts.
Research Contribution: Indian e-governance NLP benchmark.
Industry Relevance: Moderate - govt, civic tech.
Expected Outcome: OSS + paper at ICEGOV.

-- 53 of 89 --

#50. Public Transit Ridership Forecasting Post-Pandemic
Difficulty: Advanced | Startup: 6/10 | Research: 7/10 | Resume: 7/10 | Timeline: 4-5 months.
Problem Statement: Metro and bus ridership patterns broke post-COVID and again post-WFH; ARIMA-era forecasts
fail; transit authorities need fresh models.
Real-World Use Case: Metro corporations (Mumbai, Delhi, Bengaluru), BEST, BMTC.
Why This Problem Matters: Operational decisions (frequency, fleet, fares) depend on accurate ridership forecasts; data
is publicly available via GTFS.
Existing Solutions: ARIMA, basic GBM on calendar features.
Gaps in Existing Solutions: Few open works do graph-spatio-temporal forecasting on transit networks with weather,
events, and WFH proxies.
Proposed Solution: STGNN over transit network + exogenous features (weather, events, mobility indices), with
uncertainty.
Dataset Sources: GTFS feeds, BEST, BMTC, Delhi Metro open data, Google Mobility.
Technologies: PyG, GTFS-Kit, NeuralForecast.
Data Science Concepts Used: Graph time series, event-aware modelling.
Machine Learning Models: STGCN, TFT, ARIMA baseline.
Statistical Techniques: MAPE, CRPS, peak-hour error.
Visualization Requirements: Transit network map, route ridership forecast.
Research Contribution: Post-pandemic transit forecast benchmark.
Industry Relevance: Moderate-high - transit ops.
Expected Outcome: OSS + paper at Transportation Research Part C.

-- 54 of 89 --

4.8 Advanced Research-Oriented Data Science (Projects 51-60)
#51. Causal Discovery on Observational Healthcare Data
Difficulty: Research | Startup: 6/10 | Research: 10/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Causal structures in healthcare (e.g., what causes diabetic complications) are essential for policy
and treatment design; pure ML is correlational.
Real-World Use Case: Public-health research, treatment-effect estimation, policy.
Why This Problem Matters: Causal ML is one of the fastest-growing research areas (NeurIPS, KDD); reproducible
Indian-context work is rare.
Existing Solutions: PC, GES, NOTEARS, DAG-GNN, score-based methods.
Gaps in Existing Solutions: Few open works do causal discovery with mixed data + interventional sub-data;
reproducibility on real EHR is poor.
Proposed Solution: Differentiable causal discovery (NOTEARS-MLP) with interventional augmentation on
MIMIC-derived cohorts; ground-truth validation via known clinical priors.
Dataset Sources: MIMIC-IV, IHDP, synthetic SCMs.
Technologies: PyTorch, dowhy, causal-learn.
Data Science Concepts Used: DAG learning, score-based causal discovery, intervention.
Machine Learning Models: NOTEARS, DAG-GNN, GES, PC.
Statistical Techniques: SHD, F1 on edges, intervention-validation.
Visualization Requirements: Causal DAG visualiser, intervention what-if.
Research Contribution: EHR-scale causal discovery benchmark.
Industry Relevance: Medium today, very high tomorrow.
Expected Outcome: Paper at NeurIPS-Causal / ICML.

-- 55 of 89 --

#52. Data-Centric AI Quality Auditing Toolkit
Difficulty: Advanced | Startup: 10/10 | Research: 7/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: Most ML failures are data failures (label noise, drift, leakage). Data-centric AI (Andrew Ng) is the
modern frame, but Indian-context tooling is missing.
Real-World Use Case: ML teams at any scale, auditing vendor models, regulatory ML audits.
Why This Problem Matters: Audit-grade tools (Cleanlab, Galileo, Aporia) are venture-funded; an open Indian-context
alternative is publishable + monetisable.
Existing Solutions: Cleanlab, Great Expectations, Deepchecks, Galileo.
Gaps in Existing Solutions: Few open works integrate label noise + drift + leakage + bias in one toolkit with calibrated
severity scores.
Proposed Solution: Open toolkit (PyPI) combining Cleanlab-style label noise + Evidently-style drift + ydata leakage
checks + Aequitas bias, with a severity-score aggregator.
Dataset Sources: Multiple Kaggle + UCI + Indian open data sets.
Technologies: Cleanlab, Evidently, Aequitas, scikit-learn, Streamlit.
Data Science Concepts Used: Data-centric AI, label noise, drift, bias auditing.
Machine Learning Models: Confident learning, KS drift, AIF360 metrics.
Statistical Techniques: Label-noise estimate, drift score, bias disparity.
Visualization Requirements: Audit report HTML, severity dashboard.
Research Contribution: Composite data-quality benchmark.
Industry Relevance: Very high - any ML team.
Expected Outcome: OSS PyPI package + paper at MLSys-Industry.

-- 56 of 89 --

#53. Differentially Private Synthetic Tabular Data with TabDDPM
Difficulty: Research | Startup: 9/10 | Research: 10/10 | Resume: 10/10 | Timeline: 6-7 months.
Problem Statement: Tabular synthetic data with formal privacy is hard; diffusion (TabDDPM) is 2023-2024 SOTA but DP
variants are nascent.
Real-World Use Case: Healthcare, finance, government data sharing under DPDP / HIPAA / GDPR.
Why This Problem Matters: Synthetic data is a $1B+ market and a national priority post-DPDP.
Existing Solutions: CTGAN, TVAE, TabDDPM, DP-GAN, PATE-GAN.
Gaps in Existing Solutions: DP-TabDDPM has limited open implementations; privacy-utility-fidelity benchmarks are
scarce.
Proposed Solution: Build DP-TabDDPM with DP-SGD, evaluate on UCI + healthcare + finance with
membership-inference attacks.
Dataset Sources: UCI Adult, Diabetes, Loan datasets.
Technologies: PyTorch, Opacus, SDV.
Data Science Concepts Used: Diffusion models on tabular, DP-SGD, MIA, synthetic data evaluation.
Machine Learning Models: TabDDPM, DP-TabDDPM, CTGAN baselines.
Statistical Techniques: MIA AUC, TSTR accuracy, marginal/joint similarity.
Visualization Requirements: Privacy-utility curve, density overlays.
Research Contribution: Methodological contribution: DP-TabDDPM.
Industry Relevance: Very high - regulated industries.
Expected Outcome: Paper at NeurIPS / PETS + OSS library.

-- 57 of 89 --

#54. Explainable AI Benchmark for Tabular Decision Systems
Difficulty: Research | Startup: 8/10 | Research: 9/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: The XAI field has dozens of methods (SHAP, LIME, NAM, anchors, integrated gradients) but no
standardised, faithfulness-evaluated benchmark on tabular decision tasks.
Real-World Use Case: Audit teams, ML regulators (RBI, SEBI), MLOps platforms.
Why This Problem Matters: Regulators are demanding explainability; reproducible benchmarks are publishable and
adoptable.
Existing Solutions: OpenXAI, Quantus, SHAP, LIME, NAM.
Gaps in Existing Solutions: Faithfulness metrics (infidelity, ROAR) are rarely applied consistently; tabular benchmarks
lag image benchmarks.
Proposed Solution: Build a tabular XAI benchmark with faithfulness, robustness, sparsity metrics across 10 datasets
and 8 explainers; release a leaderboard.
Dataset Sources: UCI + OpenML curated subset.
Technologies: captum, SHAP, LIME, NAM, scikit-learn.
Data Science Concepts Used: Explainability, faithfulness, robustness.
Machine Learning Models: LightGBM, XGBoost, NAM, TabTransformer.
Statistical Techniques: ROAR, infidelity, stability.
Visualization Requirements: Leaderboard dashboard.
Research Contribution: Definitive XAI tabular benchmark.
Industry Relevance: Very high - regulated.
Expected Outcome: Paper at NeurIPS-Benchmarks / FAccT.

-- 58 of 89 --

#55. Foundation Model for Tabular Data (Indian Enterprise Datasets)
Difficulty: Research | Startup: 7/10 | Research: 9/10 | Resume: 10/10 | Timeline: 6 months.
Problem Statement: TabPFN, XTab, and TabFM showed tabular foundation models are feasible; Indian-context
fine-tuning and benchmarks are missing.
Real-World Use Case: Banks, telcos, insurers, retailers - everywhere tabular ML dominates.
Why This Problem Matters: If tabular FMs become viable, they replace huge swathes of ML engineering work.
Existing Solutions: TabPFN, XTab, TabFM (Microsoft, 2024), TabPFN-v2.
Gaps in Existing Solutions: Indian enterprise data has different distributions; few works study fine-tuning vs zero-shot
for Indian financial/healthcare/retail data.
Proposed Solution: Fine-tune TabPFN/XTab on a curated Indian enterprise dataset cluster; benchmark zero-shot vs
fine-tuned vs trained-from-scratch.
Dataset Sources: Indian KYC anonymised, Home Credit, German Credit, retail data.
Technologies: HuggingFace, TabPFN, PyTorch.
Data Science Concepts Used: Tabular foundation models, transfer learning, in-context learning.
Machine Learning Models: TabPFN, XTab, LightGBM baseline.
Statistical Techniques: Per-dataset accuracy, sample efficiency curves.
Visualization Requirements: Benchmark heatmap.
Research Contribution: Foundational benchmark for Indian tabular FMs.
Industry Relevance: High and rising.
Expected Outcome: Paper at NeurIPS-Tabular / ICLR.
#56. Federated Learning Framework for Cross-Hospital Models
Difficulty: Research | Startup: 7/10 | Research: 9/10 | Resume: 9/10 | Timeline: 6 months.
Problem Statement: Hospitals cannot share patient data due to DPDP/HIPAA; FL is the natural answer, but real-world
FL across hospitals is poorly studied.
Real-World Use Case: Hospital chains, research consortia, public-health agencies.
Why This Problem Matters: FL in healthcare is high-impact, regulator-aligned, and increasingly funded.
Existing Solutions: Flower, NVIDIA FLARE, FATE, FedML.
Gaps in Existing Solutions: Few works tackle non-IID across hospitals with DP + Byzantine robustness simultaneously;
clinical evaluation is rare.
Proposed Solution: Build a reference FL pipeline with FedProx + DP-SGD + Krum, evaluated on partitioned MIMIC-IV +
eICU.
Dataset Sources: MIMIC-IV, eICU.
Technologies: Flower, PyTorch, Opacus.
Data Science Concepts Used: FL, DP, Byzantine robustness, non-IID.
Machine Learning Models: FedAvg, FedProx, FedAdam, DP-FedAvg.
Statistical Techniques: AUC, AUPRC, communication rounds, DP epsilon.
Visualization Requirements: Per-hospital performance, convergence curves.
Research Contribution: Cross-hospital FL benchmark.
Industry Relevance: High - healthcare consortia.
Expected Outcome: Paper at MLHC / IEEE Big Data.

-- 59 of 89 --

#57. Self-Supervised Representation Learning for Time Series
Difficulty: Research | Startup: 6/10 | Research: 9/10 | Resume: 8/10 | Timeline: 5 months.
Problem Statement: Labelled time-series data is scarce; SSL pretraining (TS2Vec, TS-TCC, SimMTM) is a 2022-2024
frontier with little Indian-context evaluation.
Real-World Use Case: Power, finance, health, manufacturing - any time-series-heavy domain.
Why This Problem Matters: SSL pretraining is the recipe behind every foundation model; building intuition + a
benchmark is publishable.
Existing Solutions: TS2Vec, TS-TCC, SimMTM, PatchTST + masked modelling.
Gaps in Existing Solutions: Few works combine masked + contrastive objectives + foundation-model fine-tuning on a
curated benchmark.
Proposed Solution: Composite SSL pretraining (masked + contrastive) on UCR + UEA + Indian energy + ECG
datasets, then downstream classification.
Dataset Sources: UCR, UEA archive, PhysioNet ECG, POSOCO power.
Technologies: PyTorch, NeuralForecast, MLflow.
Data Science Concepts Used: SSL, masked modelling, contrastive learning, transfer learning.
Machine Learning Models: TS2Vec, PatchTST, SimMTM.
Statistical Techniques: Classification accuracy, sample efficiency, linear probing.
Visualization Requirements: Embedding t-SNE, downstream score plots.
Research Contribution: Composite SSL benchmark.
Industry Relevance: Growing - foundation models.
Expected Outcome: Paper at NeurIPS-TSL / ICML.
#58. Decision Intelligence Platform with What-If Simulation
Difficulty: Advanced | Startup: 10/10 | Research: 6/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: Most BI dashboards show what happened; decision intelligence answers 'what should we do?' via
simulation + optimisation + causal reasoning.
Real-World Use Case: Strategy teams, marketing planning, ops planning.
Why This Problem Matters: Gartner positions Decision Intelligence as a top-10 emerging tech; tooling is fragmented.
Existing Solutions: Gartner DI vendors (Aera, Quantellia), bespoke simulators.
Gaps in Existing Solutions: Few open frameworks integrate forecasting + causal + optimisation + what-if UI.
Proposed Solution: Open DI framework: forecasting (Nixtla) + causal (EconML) + optimisation (cvxpy) + Streamlit
what-if UI; case study on a retail planning task.
Dataset Sources: M5 + synthetic retail.
Technologies: Nixtla, EconML, cvxpy, Streamlit.
Data Science Concepts Used: Decision intelligence, simulation, optimisation.
Machine Learning Models: Forecasters + causal estimators + LP/MILP.
Statistical Techniques: Scenario MAPE, ROI improvement.
Visualization Requirements: Scenario tree, lever sliders, Pareto.
Research Contribution: Open DI framework.
Industry Relevance: Very high - strategy.
Expected Outcome: OSS framework + paper at KDD-Industry.

-- 60 of 89 --

#59. LLM-Driven Automated Feature Engineering
Difficulty: Research | Startup: 9/10 | Research: 8/10 | Resume: 9/10 | Timeline: 5 months.
Problem Statement: Feature engineering is 60-80% of tabular ML; AutoML systems (AutoGluon, H2O) lack semantic
awareness; LLMs can suggest domain features but verification is hard.
Real-World Use Case: DS productivity tooling, Kaggle, enterprise AutoML.
Why This Problem Matters: OpenFE, CAAFE, FeatLLM, FELIX are 2023-2024 papers; the area is wide-open.
Existing Solutions: Featuretools, OpenFE, CAAFE, FeatLLM.
Gaps in Existing Solutions: Few works combine LLM-proposed features with statistical filtering + faithfulness checks
and run end-to-end across many datasets.
Proposed Solution: LLM (Llama-3-Instruct) proposes features from schema + samples, then a statistical gating layer
accepts/rejects; benchmark on OpenML CC18.
Dataset Sources: OpenML CC18, Kaggle competition datasets.
Technologies: Llama-3, scikit-learn, LightGBM, MLflow.
Data Science Concepts Used: LLMs for code/feature generation, AutoML, statistical gating.
Machine Learning Models: LightGBM end-model, LLM feature generator.
Statistical Techniques: Accuracy lift over baseline, feature-proposal acceptance rate.
Visualization Requirements: Generated-feature explorer, lift charts.
Research Contribution: LLM-AutoFE benchmark.
Industry Relevance: Very high - DS productivity.
Expected Outcome: OSS + paper at AutoML / NeurIPS-AutoML workshop.
#60. Active Learning for Low-Resource Data Labelling
Difficulty: Research | Startup: 8/10 | Research: 8/10 | Resume: 8/10 | Timeline: 5 months.
Problem Statement: Labelled data in Indian languages, medical imaging, and niche industrial domains is scarce and
expensive; active learning + LLM weak supervision reduces costs.
Real-World Use Case: Annotation teams, vernacular NLP, medical-imaging startups.
Why This Problem Matters: Snorkel-style weak supervision + AL is mature; combining it with LLMs is a 2024 frontier.
Existing Solutions: modAL, Snorkel, ALiPy, weak-supervision pipelines.
Gaps in Existing Solutions: Few open works integrate LLM-as-annotator with AL acquisition functions + uncertainty
calibration.
Proposed Solution: Hybrid AL framework: LLM weak labels + uncertainty-based acquisition + conformal calibration,
evaluated on text + image tasks.
Dataset Sources: IndicNLP, AG News, CIFAR-10, MedMNIST.
Technologies: modAL, Snorkel, HuggingFace.
Data Science Concepts Used: Active learning, weak supervision, calibration.
Machine Learning Models: Various small classifiers; LLM annotator (Llama-3).
Statistical Techniques: Labelling cost to target accuracy, calibration.
Visualization Requirements: Cost-vs-accuracy curves.
Research Contribution: Hybrid LLM+AL benchmark.
Industry Relevance: Very high - any annotation team.
Expected Outcome: OSS + paper at NeurIPS-DCAI workshop.

-- 61 of 89 --

5. Cross-Project Comparison Tables
   Side-by-side scores for fast filtering. Sort visually by the column that matches your priority.

# Project (short) Category Diff Start Res Resume

1 Multi-Touch Attribution with Causal Uplift Modeling BA Adv 8 7 9
2 Real-Time Dynamic Pricing for E-Commerce using Conte... BA Adv 9 7 9
3 Customer Lifetime Value with Survival Analysis &amp;... BA Adv 7 7 8
4 Probabilistic Demand Forecasting with Hierarchical R... BA Adv 8 8 9
5 Next-Best-Action Engine using Contextual Bandits for... BA Adv 8 6 8
6 Bayesian Marketing Mix Modeling (MMM) for Mid-Market... BA Adv 8 6 8
7 Churn Prevention with Causal Treatment Effect Estima... BA Adv 7 7 8
8 Retail Assortment Optimisation with Graph Neural Net... BA Adv 8 8 8
9 Graph-Based Anti-Money Laundering (AML) on Transacti... FIN Res 9 9 10
10 Explainable Credit Scoring for Thin-File and First-T... FIN Adv 9 8 9
11 Reinforcement Learning Portfolio Optimisation with R... FIN Res 8 8 9
12 Real-Time UPI Fraud Detection with Streaming Graph F... FIN Res 9 8 10
13 Limit Order Book Forecasting using Deep Sequence Models FIN Res 6 8 9
14 ESG-Adjusted Asset Allocation via Multi-Objective Op... FIN Adv 7 7 8
15 Synthetic Tabular Data Generation for Financial Privacy FIN Res 9 9 9
16 Federated Learning for Credit Scoring Across Banks FIN Res 8 9 9
17 Multimodal Sepsis Early-Warning System using EHR + V... HEA Res 8 10 10
18 Diabetic Retinopathy Grading with Self-Supervised Vi... HEA Adv 8 8 9
19 ICU Length-of-Stay and Bed-Demand Forecasting HEA Adv 8 7 8
20 Drug-Drug Interaction Prediction via Heterogeneous G... HEA Res 7 9 8
21 Privacy-Preserving Mental-Health Risk Detection from... HEA Res 7 9 8
22 Wearable-Based Cardiac Arrhythmia Detection with Edg... HEA Adv 8 7 9
23 Personalised Treatment Recommendation using Counterf... HEA Res 7 9 9
24 Hospital Readmission Risk Stratification with Tempor... HEA Adv 8 7 8
25 State-Space Foundation Model for Indian Electricity ... TS Adv 8 9 9
26 Urban Traffic Flow Forecasting using Spatio-Temporal... TS Res 8 9 9
27 Renewable Energy (Solar + Wind) Forecasting with Pro... TS Adv 8 8 9
28 Multivariate Stock Volatility Forecasting with Regim... TS Res 7 8 9
29 Hyperlocal Weather Nowcasting using Radar + Satellit... TS Res 7 10 10
30 Cold-Start SKU Demand Forecasting with Time-Series F... TS Adv 8 8 9
31 Air Quality Index Forecasting using Sensor Fusion + ... TS Adv 8 8 8
32 Crop Yield Forecasting from Satellite + Climate Data TS Adv 8 9 9
33 Cross-Platform Viral Trend Prediction SOC Adv 8 7 8
34 Multimodal Misinformation Detection in Indian Languages SOC Res 8 9 9
35 Influencer Authenticity &amp; Fake Engagement Detection SOC Adv 9 6 8
36 Real-Time Brand Sentiment &amp; Crisis Detection SOC Adv 9 6 8

-- 62 of 89 --

# Project (short) Category Diff Start Res Resume

37 Consumer Intent Mining from Voice + Text in E-Commerce SOC Adv 8 7 9
38 Aspect-Based Review Summarisation with LLM Distillation SOC Adv 8 7 8
39 Last-Mile Delivery Route Optimisation with Stochasti... SUP Res 9 8 9
40 Multi-Echelon Inventory Optimisation with Deep RL SUP Res 8 8 9
41 Supply Chain Disruption Prediction from News + Shipp... SUP Adv 9 7 8
42 Warehouse Slotting Optimisation using Genetic Algori... SUP Adv 7 6 7
43 Cold Chain Pharma Logistics Monitoring with IoT + An... SUP Adv 8 6 7
44 Port Congestion &amp; Container Dwell-Time Forecasting SUP Adv 7 7 8
45 Predictive Crime Hotspot Modeling with Bias Auditing GOV Res 5 9 8
46 Real-Time Air Pollution Source Apportionment GOV Res 5 9 8
47 Flood Risk Prediction using Hydrological + Satellite... GOV Res 7 9 9
48 Smart Waste Collection Route Optimisation with IoT B... GOV Adv 7 6 7
49 Citizen Grievance Triage via NLP + Network Analysis GOV Adv 7 6 8
50 Public Transit Ridership Forecasting Post-Pandemic GOV Adv 6 7 7
51 Causal Discovery on Observational Healthcare Data RES Res 6 10 9
52 Data-Centric AI Quality Auditing Toolkit RES Adv 10 7 9
53 Differentially Private Synthetic Tabular Data with T... RES Res 9 10 10
54 Explainable AI Benchmark for Tabular Decision Systems RES Res 8 9 9
55 Foundation Model for Tabular Data (Indian Enterprise... RES Res 7 9 10
56 Federated Learning Framework for Cross-Hospital Models RES Res 7 9 9
57 Self-Supervised Representation Learning for Time Series RES Res 6 9 8
58 Decision Intelligence Platform with What-If Simulation RES Adv 10 6 9
59 LLM-Driven Automated Feature Engineering RES Res 9 8 9
60 Active Learning for Low-Resource Data Labelling RES Res 8 8 8

-- 63 of 89 --

6. Top 15 Recommended Projects (Ranked)
   Selected after weighting industry demand (35%), research-publication potential (25%), resume/hiring value
   (25%), and dataset feasibility within a 6-month M.Tech window (15%).
   Rank #1 - Project #9: Graph-Based Anti-Money Laundering (AML) on
   Transaction Networks
   Difficulty: Research | Startup: 9/10 | Research: 9/10 | Resume: 10/10
   Why It Was Selected: Highest composite score: regulator-mandated AML is a permanent problem, graph methods are
   the modern frontier, and the topic survives any 'AI hype' cycle.
   Career Value: Opens BFSI risk, fraud-ops, payment-processor, and compliance-tech roles - among the best-paid Indian
   DS niches.
   Research Value: Genuine methodological delta possible with T-GNN + SSL pretraining on AMLWorld; venue: KDD,
   IEEE Big Data.
   Industry Demand: All tier-1 Indian banks have AML model teams; consulting (KPMG, Deloitte) actively hires.
   Future Scope: Foundation for KYC, transaction monitoring, sanctions screening, and crypto compliance startups.
   Startup Potential: Very high - clear SaaS wedge for tier-2/3 banks priced out of incumbent tools.
   Hiring Value: Senior signal: graph ML + streaming + finance + regulator awareness.
   Recommended Tech Stack: PyTorch, PyG/DGL, Neo4j, Kafka/Flink, FastAPI, Docker.
   Architecture Overview: Streaming ingestion -> graph store -> nightly SSL pretraining + daily supervised fine-tune ->
   low-latency inference -> case-management UI.
   Papers to Read: Weber et al. 2019 (Anti-Money Laundering in Bitcoin); Cardoso et al. 2022 (LaundroGraph); IBM
   AMLWorld 2023.
   GitHub Repositories to Study: github.com/IBM/Multi-GNN, github.com/IBM/AMLWorld,
   github.com/pyg-team/pytorch_geometric.

-- 64 of 89 --

Rank #2 - Project #17: Multimodal Sepsis Early-Warning System using
EHR + Vitals + Notes
Difficulty: Research | Startup: 8/10 | Research: 10/10 | Resume: 10/10
Why It Was Selected: Highest research ceiling in the catalog: multimodal + irregular time-series + clinical validation is a
top-tier publication recipe.
Career Value: Opens healthcare AI, payer-provider analytics, MedTech, and academic research roles.
Research Value: Reproducible methodological contributions on MIMIC-IV; venue: MLHC, npj Digital Medicine.
Industry Demand: Hospital chains piloting real-time risk scores; insurance companies want early-warning for cost
control.
Future Scope: Foundation for clinical-decision-support startup; defensible IP + regulatory moat.
Startup Potential: Medium-high - regulatory friction is real, but high payoff once cleared.
Hiring Value: Premium signal for healthcare-AI roles globally.
Recommended Tech Stack: PyTorch, HuggingFace, BioClinicalBERT, mTAN, Conformal Prediction, FHIR.
Architecture Overview: Bedside data stream -> feature pipeline (vitals + meds + notes) -> multimodal transformer ->
conformal alert -> EHR write-back.
Papers to Read: Shashikumar 2021 (DeepAISE); Goh 2021 (Epic sepsis external validation); MIMIC-IV papers.
GitHub Repositories to Study: github.com/MIT-LCP/mimic-code, github.com/aslakey/conformal-prediction-mimic,
github.com/HazyResearch/state-spaces.
Rank #3 - Project #4: Probabilistic Demand Forecasting with
Hierarchical Reconciliation
Difficulty: Advanced | Startup: 8/10 | Research: 8/10 | Resume: 9/10
Why It Was Selected: Universally relevant, high research delta (probabilistic + hierarchical reconciliation), and large
dataset availability.
Career Value: Direct path to senior forecasting/data-science roles across retail, FMCG, pharma, energy.
Research Value: Concrete IJF / KDD-Forecasting workshop paper feasible; reproducible on M5.
Industry Demand: Every retail/CPG firm runs demand-planning teams; demand for probabilistic forecasting is rising.
Future Scope: Foundation for verticalised forecasting SaaS or consultancy.
Startup Potential: High - many firms still use Excel-based planning; SaaS opportunity exists.
Hiring Value: Top-tier signal for senior forecasting/planning roles.
Recommended Tech Stack: PyTorch Forecasting, GluonTS, NeuralForecast, MLflow, Airflow.
Architecture Overview: Data lake -> feature mart -> global TFT training -> probabilistic reconciliation -> planning
dashboard.
Papers to Read: Salinas 2020 (DeepAR); Lim 2021 (TFT); Rangapuram 2021 (Hierarchical end-to-end).
GitHub Repositories to Study: github.com/Nixtla/neuralforecast, github.com/jdb78/pytorch-forecasting,
github.com/awslabs/gluonts.

-- 65 of 89 --

Rank #4 - Project #26: Urban Traffic Flow Forecasting using
Spatio-Temporal Graph Transformers
Difficulty: Research | Startup: 8/10 | Research: 9/10 | Resume: 9/10
Why It Was Selected: Smart-cities are a national priority; STGNNs are SOTA and the topic generalises to ride-hailing,
traffic, and logistics.
Career Value: Opens ML-engineer, ride-hailing, smart-city, and research-lab roles.
Research Value: SSL pretraining for traffic is a publishable contribution; venue: KDD, NeurIPS.
Industry Demand: Smart-city tenders + ride-hailing analytics + last-mile delivery all need this.
Future Scope: Foundation for traffic-tech SaaS (DataPolaris-style).
Startup Potential: Medium-high - long sales cycles but very large TAM.
Hiring Value: Premium signal for senior ML-engineer roles.
Recommended Tech Stack: PyG, PyTorch, OSMnx, FastAPI, Streamlit.
Architecture Overview: Sensor ingestion -> graph construction -> SSL pretraining -> downstream forecast head -> map
UI.
Papers to Read: Li 2018 (DCRNN); Wu 2019 (Graph WaveNet); Liu 2023 (PDFormer).
GitHub Repositories to Study: github.com/LibCity/Bigscity-LibCity, github.com/liangzhehan/DMSTGCN.
Rank #5 - Project #16: Federated Learning for Credit Scoring Across
Banks
Difficulty: Research | Startup: 8/10 | Research: 9/10 | Resume: 9/10
Why It Was Selected: Account-aggregator era + DPDP make federated credit the canonical Indian fintech research
problem.
Career Value: Opens BFSI ML, account-aggregator, NBFC, and applied-research roles.
Research Value: DP + Byzantine + non-IID is a publishable composite contribution; venue: IEEE Big Data, ICLR-FL.
Industry Demand: RBI sandbox, NBFCs, account-aggregators all want this.
Future Scope: Foundation for fintech-infra startup (FL-as-a-service for banks).
Startup Potential: Very high - whitespace + regulatory tailwinds.
Hiring Value: Strong senior signal: privacy + ML + finance.
Recommended Tech Stack: Flower, PyTorch, Opacus, gRPC.
Architecture Overview: Bank-local trainer -> aggregator (secure aggregation) -> global model -> per-bank fine-tune.
Papers to Read: McMahan 2017 (FedAvg); Li 2020 (FedProx); Andrew 2021 (DP-FedAvg).
GitHub Repositories to Study: github.com/adap/flower, github.com/litian96/FedProx, github.com/pytorch/opacus.

-- 66 of 89 --

Rank #6 - Project #2: Real-Time Dynamic Pricing for E-Commerce using
Contextual Bandits + RL
Difficulty: Advanced | Startup: 9/10 | Research: 7/10 | Resume: 9/10
Why It Was Selected: Dynamic pricing is the highest-ROI commercial lever and combines bandits, offline RL, and
constrained optimisation.
Career Value: Opens senior ML and pricing-science roles at retail, travel, ride-hailing.
Research Value: OPE + constraints on M5 yields a workshop paper; venue: RecSys-Industry / KDD-ADS.
Industry Demand: Every marketplace, hotel chain, ride-hailing app, ad exchange wants this.
Future Scope: Foundation for pricing-SaaS in mid-market retail.
Startup Potential: Very high - clear $$$ ROI translates into easy enterprise sales.
Hiring Value: Premium signal for senior ML and applied-research roles.
Recommended Tech Stack: PyTorch, Vowpal Wabbit, RLlib, Redis, FastAPI.
Architecture Overview: Logged data -> demand simulator -> bandit/RL training -> OPE -> live deployment with
guardrails.
Papers to Read: Li 2010 (LinUCB); Kumar 2022 (NTS); Fujimoto 2019 (BCQ); Kumar 2020 (CQL).
GitHub Repositories to Study: github.com/VowpalWabbit/vowpal_wabbit, github.com/ray-project/ray,
github.com/sfujim/BCQ.
Rank #7 - Project #10: Explainable Credit Scoring for Thin-File and
First-Time Borrowers
Difficulty: Advanced | Startup: 9/10 | Research: 8/10 | Resume: 9/10
Why It Was Selected: Most regulator-aligned, hiring-relevant project for BFSI ML in India.
Career Value: Opens senior credit-risk and ML-platform roles at every NBFC, BNPL, bank.
Research Value: Glass-box + fairness + counterfactuals is publishable at FAccT / KDD-FinTech.
Industry Demand: DPDP + Digital Lending Guidelines + financial inclusion = massive demand.
Future Scope: Foundation for credit-decisioning SaaS (Cred-fintech-infra).
Startup Potential: Very high - whitespace + regulator-friendly.
Hiring Value: Premium signal: explainability + fairness + monotonic ML.
Recommended Tech Stack: LightGBM (monotonic), PyTorch, NAM, FairLearn, Aequitas, MLflow.
Architecture Overview: Bureau + alt-data ingestion -> monotonic + NAM ensemble -> SHAP + counterfactuals ->
fairness audit -> decisioning API.
Papers to Read: Agarwal 2021 (NAM); Mothilal 2020 (DiCE); FATE-related works.
GitHub Repositories to Study: github.com/microsoft/LightGBM,
github.com/google-research/google-research/tree/master/neural_additive_models.

-- 67 of 89 --

Rank #8 - Project #25: State-Space Foundation Model for Indian
Electricity Load
Difficulty: Advanced | Startup: 8/10 | Research: 9/10 | Resume: 9/10
Why It Was Selected: POSOCO data + foundation models + Indian context = perfect Indian-flavoured contribution.
Career Value: Opens energy-tech, grid-ops, climate-tech roles.
Research Value: Foundation-model fine-tune benchmark is publishable; venue: NeurIPS-TSL, Energy & Buildings.
Industry Demand: Power sector is rapidly digitising; tender pipeline is large.
Future Scope: Foundation for energy-forecasting SaaS for discoms/IPPs.
Startup Potential: High - long sales cycles but large TAM.
Hiring Value: Strong signal: foundation models + domain + Indian impact.
Recommended Tech Stack: HuggingFace, NeuralForecast, GluonTS, Streamlit.
Architecture Overview: POSOCO API -> feature mart -> Chronos fine-tune -> probabilistic forecast service -> dispatch
dashboard.
Papers to Read: Das 2024 (Chronos); Ansari 2024 (Chronos paper); Lim 2021 (TFT).
GitHub Repositories to Study: github.com/amazon-science/chronos-forecasting, github.com/Nixtla/neuralforecast.
Rank #9 - Project #53: Differentially Private Synthetic Tabular Data with
TabDDPM
Difficulty: Research | Startup: 9/10 | Research: 10/10 | Resume: 10/10
Why It Was Selected: Strongest pure-research project: DP-TabDDPM is a publishable methodological contribution with
broad downstream demand.
Career Value: Opens applied-research, privacy-engineering, and PhD trajectory.
Research Value: Top-tier paper feasible (NeurIPS, PETS) due to method novelty.
Industry Demand: Synthetic data is a fast-growing market under DPDP / HIPAA / GDPR.
Future Scope: Foundation for synthetic-data startup (think Indian Gretel).
Startup Potential: Very high - regulated industries pay for compliance.
Hiring Value: Premium signal for research roles and senior privacy-engineering.
Recommended Tech Stack: PyTorch, Opacus, SDV.
Architecture Overview: Real tabular dataset -> DP-TabDDPM training -> MIA evaluation -> downstream utility -> CLI for
enterprises.
Papers to Read: Kotelnikov 2023 (TabDDPM); Abadi 2016 (DP-SGD); Shokri 2017 (MIA).
GitHub Repositories to Study: github.com/yandex-research/tab-ddpm, github.com/pytorch/opacus.

-- 68 of 89 --

Rank #10 - Project #47: Flood Risk Prediction using Hydrological +
Satellite Data
Difficulty: Research | Startup: 7/10 | Research: 9/10 | Resume: 9/10
Why It Was Selected: Climate-AI is a global research priority; PINN on Indian basins is high-impact and policy-aligned.
Career Value: Opens climate-tech, parametric-insurance, govt-research roles.
Research Value: Publishable at NeurIPS-Climate, Nature Comm. Earth & Env.
Industry Demand: Disaster management + climate-insurance demand is rising fast.
Future Scope: Foundation for parametric flood-insurance product.
Startup Potential: Medium-high - long sales cycles but climate-aligned tailwinds.
Hiring Value: Premium research signal.
Recommended Tech Stack: PyTorch, xarray, Earth Engine.
Architecture Overview: Sentinel-1 + IMD + DEM ingestion -> PINN training -> flood-extent inference -> alert maps.
Papers to Read: Raissi 2019 (PINN); Nearing 2024 (Google Floods); Sit 2020 (deep flood mapping).
GitHub Repositories to Study: github.com/google-research/google-research/tree/master/floods,
github.com/maziarraissi/PINNs.
Rank #11 - Project #29: Hyperlocal Weather Nowcasting using Radar +
Satellite Fusion
Difficulty: Research | Startup: 7/10 | Research: 10/10 | Resume: 10/10
Why It Was Selected: Nowcasting + diffusion models is one of the highest-ceiling ML+climate research directions.
Career Value: Premium for research-scientist roles (DeepMind, Google Research, ISRO, Climate AI).
Research Value: Top-tier feasible (NeurIPS, AAAI) with novel diffusion baselines.
Industry Demand: Aviation, agriculture, disaster mgmt need short-term forecasts.
Future Scope: Foundation for nowcasting-as-a-service for insurance/agriculture.
Startup Potential: High - very high research signal.
Hiring Value: Premium signal for climate-ML, top labs.
Recommended Tech Stack: PyTorch, einops, xarray.
Architecture Overview: Radar + satellite ingestion -> latent diffusion training -> nowcast inference -> alert maps.
Papers to Read: Sonderby 2020 (MetNet); Ravuri 2021 (DGMR); Andrychowicz 2023 (DeepMind nowcasting).
GitHub Repositories to Study: github.com/google-research/maxim, github.com/openclimatefix/skillful_nowcasting.

-- 69 of 89 --

Rank #12 - Project #12: Real-Time UPI Fraud Detection with Streaming
Graph Features
Difficulty: Research | Startup: 9/10 | Research: 8/10 | Resume: 10/10
Why It Was Selected: Highest commercial urgency in BFSI; streaming GNN under 100ms is a rare-skill signal.
Career Value: Opens senior ML-engineering roles at every Indian fintech.
Research Value: Streaming GNN benchmark is publishable; venue: KDD-ADS, IEEE Big Data.
Industry Demand: NPCI + every Indian bank cares; growth runway is enormous.
Future Scope: Foundation for real-time fraud-infra startup.
Startup Potential: Very high - dollars at stake = easy enterprise sales.
Hiring Value: Premium senior signal: graph ML + streaming + fintech.
Recommended Tech Stack: Kafka, Flink, Memgraph, PyG, ONNX.
Architecture Overview: Stream ingestion -> incremental graph feature store -> cascade scoring -> case-management
UI.
Papers to Read: Liu 2024 (TGN survey); Trivedi 2019 (DyRep); various streaming-GNN papers.
GitHub Repositories to Study: github.com/twitter-research/tgn, github.com/snap-stanford/distributed-pagerank.
Rank #13 - Project #33: Cross-Platform Viral Trend Prediction
Difficulty: Advanced | Startup: 8/10 | Research: 7/10 | Resume: 8/10
Why It Was Selected: Hot topic with clear commercial wedge; multilingual Indian focus is a moat.
Career Value: Opens marketing-tech, comms, civic-tech roles.
Research Value: Multilingual trend benchmark is publishable; venue: WebSci, WSDM.
Industry Demand: Marketing platforms hungry for India-specific tooling.
Future Scope: Strong startup wedge in marketing analytics.
Startup Potential: Very high - clear customer + revenue path.
Hiring Value: Strong for marketing-DS / product-DS roles.
Recommended Tech Stack: HuggingFace, IndicBERT, Tick, FastAPI.
Architecture Overview: Multi-API ingestion -> trend detection -> cross-platform forecast -> alert dashboard.
Papers to Read: Hawkes 1971; Bacry 2015 (Tick); Doshi 2024 (IndicBERT).
GitHub Repositories to Study: github.com/X-DataInitiative/tick, github.com/AI4Bharat/IndicBERT.

-- 70 of 89 --

Rank #14 - Project #18: Diabetic Retinopathy Grading with
Self-Supervised Vision Transformers
Difficulty: Advanced | Startup: 8/10 | Research: 8/10 | Resume: 9/10
Why It Was Selected: Healthcare AI with Indian-population data and accessible compute - very feasible in 6 months.
Career Value: Opens healthcare-AI, MedTech, and clinical-research roles.
Research Value: SSL on Indian eye data + selective prediction is publishable at MIDL / MICCAI-W.
Industry Demand: Government screening missions + private chains both want this.
Future Scope: Foundation for tele-ophthalmology startup.
Startup Potential: High - clear clinical wedge.
Hiring Value: Strong signal: SSL + computer vision + healthcare.
Recommended Tech Stack: PyTorch, timm, DINOv2, Gradio.
Architecture Overview: Image ingestion -> SSL pretrain -> fine-tune -> selective head -> screening app.
Papers to Read: Caron 2021 (DINO); Oquab 2024 (DINOv2); IDx-DR clinical papers.
GitHub Repositories to Study: github.com/facebookresearch/dinov2, github.com/rwightman/pytorch-image-models.
Rank #15 - Project #39: Last-Mile Delivery Route Optimisation with
Stochastic ETAs
Difficulty: Research | Startup: 9/10 | Research: 8/10 | Resume: 9/10
Why It Was Selected: Combines learnt CO + RL + simulation; demand from every Indian Q-commerce and logistics firm.
Career Value: Opens senior ML-engineer roles at logistics + Q-commerce firms.
Research Value: Stochastic VRP benchmark is publishable at NeurIPS-OPT / INFORMS.
Industry Demand: Q-commerce + 3PL is one of the highest-growth Indian segments.
Future Scope: Foundation for routing-optimisation-as-a-service.
Startup Potential: Very high - quantifiable ROI = easy sales.
Hiring Value: Premium signal: combinatorial optimisation + RL + ops.
Recommended Tech Stack: PyTorch, OR-Tools, OSRM.
Architecture Overview: Order ingestion -> ETA simulator -> POMO/AM training -> live router -> driver-app integration.
Papers to Read: Kool 2019 (Attention Model); Kwon 2020 (POMO); Bdeir 2024 (NeuOpt).
GitHub Repositories to Study: github.com/wouterkool/attention-learn-to-route, github.com/yd-kwon/POMO.

-- 71 of 89 --

7. Special Analysis: Best Projects by Career Track
   Data Scientist Roles (product / growth)
   Generalist DS roles value end-to-end ownership of a measurable business metric. These five span
   forecasting, causal uplift, attribution, recommendation, and churn - the exact stack product-DS interviews
   examine.
   bullet #4 Probabilistic Demand Forecasting with Hierarchical Reconciliation (S:8/R:8/Re:9)
   bullet #3 Customer Lifetime Value with Survival Analysis & Transformers (S:7/R:7/Re:8)
   bullet #1 Multi-Touch Attribution with Causal Uplift Modeling (S:8/R:7/Re:9)
   bullet #5 Next-Best-Action Engine using Contextual Bandits for CRM (S:8/R:6/Re:8)
   bullet #7 Churn Prevention with Causal Treatment Effect Estimation (S:7/R:7/Re:8)
   Senior Data Analyst Roles
   Senior analyst interviews probe forecasting, MMM, transit ridership, ABSA, and grievance-style classification

- all high-leverage analyst work.
  bullet #4 Probabilistic Demand Forecasting with Hierarchical Reconciliation (S:8/R:8/Re:9)
  bullet #6 Bayesian Marketing Mix Modeling (MMM) for Mid-Market Indian Brands (S:8/R:6/Re:8)
  bullet #50 Public Transit Ridership Forecasting Post-Pandemic (S:6/R:7/Re:7)
  bullet #38 Aspect-Based Review Summarisation with LLM Distillation (S:8/R:7/Re:8)
  bullet #49 Citizen Grievance Triage via NLP + Network Analysis (S:7/R:6/Re:8)
  Business Analyst Roles
  BA interviews want attribution, NBA, MMM, churn, and crisis dashboards - direct stakeholder-facing
  analytics.
  bullet #1 Multi-Touch Attribution with Causal Uplift Modeling (S:8/R:7/Re:9)
  bullet #5 Next-Best-Action Engine using Contextual Bandits for CRM (S:8/R:6/Re:8)
  bullet #6 Bayesian Marketing Mix Modeling (MMM) for Mid-Market Indian Brands (S:8/R:6/Re:8)
  bullet #7 Churn Prevention with Causal Treatment Effect Estimation (S:7/R:7/Re:8)
  bullet #36 Real-Time Brand Sentiment & Crisis Detection (S:9/R:6/Re:8)
  ML Engineer Roles
  ML-Eng roles want low-latency, scalable, edge or streaming systems. UPI fraud, traffic, routing, pricing, and
  wearables fit.
  bullet #12 Real-Time UPI Fraud Detection with Streaming Graph Features (S:9/R:8/Re:10)
  bullet #26 Urban Traffic Flow Forecasting using Spatio-Temporal Graph Transformers (S:8/R:9/Re:9)
  bullet #39 Last-Mile Delivery Route Optimisation with Stochastic ETAs (S:9/R:8/Re:9)
  bullet #2 Real-Time Dynamic Pricing for E-Commerce using Contextual Bandits + RL (S:9/R:7/Re:9)
  bullet #22 Wearable-Based Cardiac Arrhythmia Detection with Edge ML (S:8/R:7/Re:9)

-- 72 of 89 --

Research Scientist Roles
Research-scientist hiring values papers and methodological novelty: sepsis, causal discovery,
DP-TabDDPM, nowcasting, FL.
bullet #17 Multimodal Sepsis Early-Warning System using EHR + Vitals + Notes (S:8/R:10/Re:10)
bullet #51 Causal Discovery on Observational Healthcare Data (S:6/R:10/Re:9)
bullet #53 Differentially Private Synthetic Tabular Data with TabDDPM (S:9/R:10/Re:10)
bullet #29 Hyperlocal Weather Nowcasting using Radar + Satellite Fusion (S:7/R:10/Re:10)
bullet #56 Federated Learning Framework for Cross-Hospital Models (S:7/R:9/Re:9)
FinTech Careers
Indian FinTech is the hottest hiring segment after BigTech. AML, glass-box credit, UPI fraud, federated
credit, ESG.
bullet #9 Graph-Based Anti-Money Laundering (AML) on Transaction Networks (S:9/R:9/Re:10)
bullet #10 Explainable Credit Scoring for Thin-File and First-Time Borrowers (S:9/R:8/Re:9)
bullet #12 Real-Time UPI Fraud Detection with Streaming Graph Features (S:9/R:8/Re:10)
bullet #16 Federated Learning for Credit Scoring Across Banks (S:8/R:9/Re:9)
bullet #14 ESG-Adjusted Asset Allocation via Multi-Objective Optimisation (S:7/R:7/Re:8)
Healthcare Careers
HealthTech hiring values clinical relevance: sepsis, HTE, DR grading, readmission, mental health privacy.
bullet #17 Multimodal Sepsis Early-Warning System using EHR + Vitals + Notes (S:8/R:10/Re:10)
bullet #23 Personalised Treatment Recommendation using Counterfactual Inference (S:7/R:9/Re:9)
bullet #18 Diabetic Retinopathy Grading with Self-Supervised Vision Transformers (S:8/R:8/Re:9)
bullet #24 Hospital Readmission Risk Stratification with Temporal Embeddings (S:8/R:7/Re:8)
bullet #21 Privacy-Preserving Mental-Health Risk Detection from Behavioural Signals (S:7/R:9/Re:8)
Government Research Labs (CDAC, ISRO, DRDO, NIC)
Govt labs prioritise mission impact: crop yield, flood risk, crime fairness, pollution apportionment, transit.
bullet #32 Crop Yield Forecasting from Satellite + Climate Data (S:8/R:9/Re:9)
bullet #47 Flood Risk Prediction using Hydrological + Satellite Data (S:7/R:9/Re:9)
bullet #45 Predictive Crime Hotspot Modeling with Bias Auditing (S:5/R:9/Re:8)
bullet #46 Real-Time Air Pollution Source Apportionment (S:5/R:9/Re:8)
bullet #50 Public Transit Ridership Forecasting Post-Pandemic (S:6/R:7/Re:7)

-- 73 of 89 --

PhD Applications
Top PhD programmes (MIT, Stanford, CMU, IISc) value methodological depth + reproducible benchmarks.
bullet #17 Multimodal Sepsis Early-Warning System using EHR + Vitals + Notes (S:8/R:10/Re:10)
bullet #29 Hyperlocal Weather Nowcasting using Radar + Satellite Fusion (S:7/R:10/Re:10)
bullet #51 Causal Discovery on Observational Healthcare Data (S:6/R:10/Re:9)
bullet #53 Differentially Private Synthetic Tabular Data with TabDDPM (S:9/R:10/Re:10)
bullet #56 Federated Learning Framework for Cross-Hospital Models (S:7/R:9/Re:9)
Startup Founders
Best founder bets combine clear customer need + defensible moat: data-quality, decision intelligence, AML,
attribution, UPI fraud.
bullet #52 Data-Centric AI Quality Auditing Toolkit (S:10/R:7/Re:9)
bullet #58 Decision Intelligence Platform with What-If Simulation (S:10/R:6/Re:9)
bullet #9 Graph-Based Anti-Money Laundering (AML) on Transaction Networks (S:9/R:9/Re:10)
bullet #1 Multi-Touch Attribution with Causal Uplift Modeling (S:8/R:7/Re:9)
bullet #12 Real-Time UPI Fraud Detection with Streaming Graph Features (S:9/R:8/Re:10)

-- 74 of 89 --

8. Implementation Roadmap for the Top 10 (10-Phase
   Plan)
   A consistent 10-phase plan applied to each of the top 10 projects. Each phase lists the concrete deliverable,
   not just an activity, so progress is auditable to your guide.
   Project #9: Graph-Based Anti-Money Laundering (AML) on Transaction
   Networks
   Phase 1 - Problem Understanding (Week 1-2)
   Write the problem brief (1 page), the success metric (offline + business), the unit of analysis, the stakeholders, and the
   regulatory / ethical constraints. Lock these with your guide before touching data.
   Phase 2 - Data Collection (Week 2-4)
   Acquire all datasets, document licences, write loaders, and store raw immutable copies. Build a data dictionary.
   Phase 3 - Data Cleaning (Week 4-6)
   De-duplicate, handle missingness with explicit policy, encode types, fix leakage, and build a single canonical interim
   dataset. Write data-quality assertions (Great Expectations / pandera).
   Phase 4 - EDA (Week 6-8)
   Run univariate, bivariate, and temporal EDA; build the first dashboards; record 5-10 hypotheses with evidence.
   Phase 5 - Feature Engineering (Week 8-10)
   Build the feature store, with leakage tests, drift baselines, and a feature catalogue. Lock the train/val/test split.
   Phase 6 - Model Building (Week 10-16)
   Train baseline -> intermediate -> SOTA models, with experiment tracking (MLflow / Weights & Biases). Run 20+
   experiments minimum and log all configs.
   Phase 7 - Evaluation (Week 16-18)
   Offline metrics + calibration + fairness + robustness; counterfactual or backtest evaluation; error analysis with a written
   'failure modes' section.
   Phase 8 - Deployment (Week 18-22)
   Containerise, write inference API (FastAPI), build the UI (Streamlit / React), set up CI/CD, monitoring (Prometheus /
   Grafana), and a model registry.
   Phase 9 - Research Documentation (Week 22-24)
   Write the thesis: literature review, method, experiments, ablations, ethics, limitations, future work. Include a
   reproducibility statement and code/data release plan.
   Phase 10 - Publication Strategy (Week 24-26)
   Choose venue (workshop -> conference -> journal escalation), prepare camera-ready, release OSS + dataset + model
   card, post on arXiv, and run a LinkedIn / blog launch.

-- 75 of 89 --

Project #17: Multimodal Sepsis Early-Warning System using EHR +
Vitals + Notes
Phase 1 - Problem Understanding (Week 1-2)
Write the problem brief (1 page), the success metric (offline + business), the unit of analysis, the stakeholders, and the
regulatory / ethical constraints. Lock these with your guide before touching data.
Phase 2 - Data Collection (Week 2-4)
Acquire all datasets, document licences, write loaders, and store raw immutable copies. Build a data dictionary.
Phase 3 - Data Cleaning (Week 4-6)
De-duplicate, handle missingness with explicit policy, encode types, fix leakage, and build a single canonical interim
dataset. Write data-quality assertions (Great Expectations / pandera).
Phase 4 - EDA (Week 6-8)
Run univariate, bivariate, and temporal EDA; build the first dashboards; record 5-10 hypotheses with evidence.
Phase 5 - Feature Engineering (Week 8-10)
Build the feature store, with leakage tests, drift baselines, and a feature catalogue. Lock the train/val/test split.
Phase 6 - Model Building (Week 10-16)
Train baseline -> intermediate -> SOTA models, with experiment tracking (MLflow / Weights & Biases). Run 20+
experiments minimum and log all configs.
Phase 7 - Evaluation (Week 16-18)
Offline metrics + calibration + fairness + robustness; counterfactual or backtest evaluation; error analysis with a written
'failure modes' section.
Phase 8 - Deployment (Week 18-22)
Containerise, write inference API (FastAPI), build the UI (Streamlit / React), set up CI/CD, monitoring (Prometheus /
Grafana), and a model registry.
Phase 9 - Research Documentation (Week 22-24)
Write the thesis: literature review, method, experiments, ablations, ethics, limitations, future work. Include a
reproducibility statement and code/data release plan.
Phase 10 - Publication Strategy (Week 24-26)
Choose venue (workshop -> conference -> journal escalation), prepare camera-ready, release OSS + dataset + model
card, post on arXiv, and run a LinkedIn / blog launch.

-- 76 of 89 --

Project #4: Probabilistic Demand Forecasting with Hierarchical
Reconciliation
Phase 1 - Problem Understanding (Week 1-2)
Write the problem brief (1 page), the success metric (offline + business), the unit of analysis, the stakeholders, and the
regulatory / ethical constraints. Lock these with your guide before touching data.
Phase 2 - Data Collection (Week 2-4)
Acquire all datasets, document licences, write loaders, and store raw immutable copies. Build a data dictionary.
Phase 3 - Data Cleaning (Week 4-6)
De-duplicate, handle missingness with explicit policy, encode types, fix leakage, and build a single canonical interim
dataset. Write data-quality assertions (Great Expectations / pandera).
Phase 4 - EDA (Week 6-8)
Run univariate, bivariate, and temporal EDA; build the first dashboards; record 5-10 hypotheses with evidence.
Phase 5 - Feature Engineering (Week 8-10)
Build the feature store, with leakage tests, drift baselines, and a feature catalogue. Lock the train/val/test split.
Phase 6 - Model Building (Week 10-16)
Train baseline -> intermediate -> SOTA models, with experiment tracking (MLflow / Weights & Biases). Run 20+
experiments minimum and log all configs.
Phase 7 - Evaluation (Week 16-18)
Offline metrics + calibration + fairness + robustness; counterfactual or backtest evaluation; error analysis with a written
'failure modes' section.
Phase 8 - Deployment (Week 18-22)
Containerise, write inference API (FastAPI), build the UI (Streamlit / React), set up CI/CD, monitoring (Prometheus /
Grafana), and a model registry.
Phase 9 - Research Documentation (Week 22-24)
Write the thesis: literature review, method, experiments, ablations, ethics, limitations, future work. Include a
reproducibility statement and code/data release plan.
Phase 10 - Publication Strategy (Week 24-26)
Choose venue (workshop -> conference -> journal escalation), prepare camera-ready, release OSS + dataset + model
card, post on arXiv, and run a LinkedIn / blog launch.

-- 77 of 89 --

Project #26: Urban Traffic Flow Forecasting using Spatio-Temporal
Graph Transformers
Phase 1 - Problem Understanding (Week 1-2)
Write the problem brief (1 page), the success metric (offline + business), the unit of analysis, the stakeholders, and the
regulatory / ethical constraints. Lock these with your guide before touching data.
Phase 2 - Data Collection (Week 2-4)
Acquire all datasets, document licences, write loaders, and store raw immutable copies. Build a data dictionary.
Phase 3 - Data Cleaning (Week 4-6)
De-duplicate, handle missingness with explicit policy, encode types, fix leakage, and build a single canonical interim
dataset. Write data-quality assertions (Great Expectations / pandera).
Phase 4 - EDA (Week 6-8)
Run univariate, bivariate, and temporal EDA; build the first dashboards; record 5-10 hypotheses with evidence.
Phase 5 - Feature Engineering (Week 8-10)
Build the feature store, with leakage tests, drift baselines, and a feature catalogue. Lock the train/val/test split.
Phase 6 - Model Building (Week 10-16)
Train baseline -> intermediate -> SOTA models, with experiment tracking (MLflow / Weights & Biases). Run 20+
experiments minimum and log all configs.
Phase 7 - Evaluation (Week 16-18)
Offline metrics + calibration + fairness + robustness; counterfactual or backtest evaluation; error analysis with a written
'failure modes' section.
Phase 8 - Deployment (Week 18-22)
Containerise, write inference API (FastAPI), build the UI (Streamlit / React), set up CI/CD, monitoring (Prometheus /
Grafana), and a model registry.
Phase 9 - Research Documentation (Week 22-24)
Write the thesis: literature review, method, experiments, ablations, ethics, limitations, future work. Include a
reproducibility statement and code/data release plan.
Phase 10 - Publication Strategy (Week 24-26)
Choose venue (workshop -> conference -> journal escalation), prepare camera-ready, release OSS + dataset + model
card, post on arXiv, and run a LinkedIn / blog launch.

-- 78 of 89 --

Project #16: Federated Learning for Credit Scoring Across Banks
Phase 1 - Problem Understanding (Week 1-2)
Write the problem brief (1 page), the success metric (offline + business), the unit of analysis, the stakeholders, and the
regulatory / ethical constraints. Lock these with your guide before touching data.
Phase 2 - Data Collection (Week 2-4)
Acquire all datasets, document licences, write loaders, and store raw immutable copies. Build a data dictionary.
Phase 3 - Data Cleaning (Week 4-6)
De-duplicate, handle missingness with explicit policy, encode types, fix leakage, and build a single canonical interim
dataset. Write data-quality assertions (Great Expectations / pandera).
Phase 4 - EDA (Week 6-8)
Run univariate, bivariate, and temporal EDA; build the first dashboards; record 5-10 hypotheses with evidence.
Phase 5 - Feature Engineering (Week 8-10)
Build the feature store, with leakage tests, drift baselines, and a feature catalogue. Lock the train/val/test split.
Phase 6 - Model Building (Week 10-16)
Train baseline -> intermediate -> SOTA models, with experiment tracking (MLflow / Weights & Biases). Run 20+
experiments minimum and log all configs.
Phase 7 - Evaluation (Week 16-18)
Offline metrics + calibration + fairness + robustness; counterfactual or backtest evaluation; error analysis with a written
'failure modes' section.
Phase 8 - Deployment (Week 18-22)
Containerise, write inference API (FastAPI), build the UI (Streamlit / React), set up CI/CD, monitoring (Prometheus /
Grafana), and a model registry.
Phase 9 - Research Documentation (Week 22-24)
Write the thesis: literature review, method, experiments, ablations, ethics, limitations, future work. Include a
reproducibility statement and code/data release plan.
Phase 10 - Publication Strategy (Week 24-26)
Choose venue (workshop -> conference -> journal escalation), prepare camera-ready, release OSS + dataset + model
card, post on arXiv, and run a LinkedIn / blog launch.

-- 79 of 89 --

Project #2: Real-Time Dynamic Pricing for E-Commerce using
Contextual Bandits + RL
Phase 1 - Problem Understanding (Week 1-2)
Write the problem brief (1 page), the success metric (offline + business), the unit of analysis, the stakeholders, and the
regulatory / ethical constraints. Lock these with your guide before touching data.
Phase 2 - Data Collection (Week 2-4)
Acquire all datasets, document licences, write loaders, and store raw immutable copies. Build a data dictionary.
Phase 3 - Data Cleaning (Week 4-6)
De-duplicate, handle missingness with explicit policy, encode types, fix leakage, and build a single canonical interim
dataset. Write data-quality assertions (Great Expectations / pandera).
Phase 4 - EDA (Week 6-8)
Run univariate, bivariate, and temporal EDA; build the first dashboards; record 5-10 hypotheses with evidence.
Phase 5 - Feature Engineering (Week 8-10)
Build the feature store, with leakage tests, drift baselines, and a feature catalogue. Lock the train/val/test split.
Phase 6 - Model Building (Week 10-16)
Train baseline -> intermediate -> SOTA models, with experiment tracking (MLflow / Weights & Biases). Run 20+
experiments minimum and log all configs.
Phase 7 - Evaluation (Week 16-18)
Offline metrics + calibration + fairness + robustness; counterfactual or backtest evaluation; error analysis with a written
'failure modes' section.
Phase 8 - Deployment (Week 18-22)
Containerise, write inference API (FastAPI), build the UI (Streamlit / React), set up CI/CD, monitoring (Prometheus /
Grafana), and a model registry.
Phase 9 - Research Documentation (Week 22-24)
Write the thesis: literature review, method, experiments, ablations, ethics, limitations, future work. Include a
reproducibility statement and code/data release plan.
Phase 10 - Publication Strategy (Week 24-26)
Choose venue (workshop -> conference -> journal escalation), prepare camera-ready, release OSS + dataset + model
card, post on arXiv, and run a LinkedIn / blog launch.

-- 80 of 89 --

Project #10: Explainable Credit Scoring for Thin-File and First-Time
Borrowers
Phase 1 - Problem Understanding (Week 1-2)
Write the problem brief (1 page), the success metric (offline + business), the unit of analysis, the stakeholders, and the
regulatory / ethical constraints. Lock these with your guide before touching data.
Phase 2 - Data Collection (Week 2-4)
Acquire all datasets, document licences, write loaders, and store raw immutable copies. Build a data dictionary.
Phase 3 - Data Cleaning (Week 4-6)
De-duplicate, handle missingness with explicit policy, encode types, fix leakage, and build a single canonical interim
dataset. Write data-quality assertions (Great Expectations / pandera).
Phase 4 - EDA (Week 6-8)
Run univariate, bivariate, and temporal EDA; build the first dashboards; record 5-10 hypotheses with evidence.
Phase 5 - Feature Engineering (Week 8-10)
Build the feature store, with leakage tests, drift baselines, and a feature catalogue. Lock the train/val/test split.
Phase 6 - Model Building (Week 10-16)
Train baseline -> intermediate -> SOTA models, with experiment tracking (MLflow / Weights & Biases). Run 20+
experiments minimum and log all configs.
Phase 7 - Evaluation (Week 16-18)
Offline metrics + calibration + fairness + robustness; counterfactual or backtest evaluation; error analysis with a written
'failure modes' section.
Phase 8 - Deployment (Week 18-22)
Containerise, write inference API (FastAPI), build the UI (Streamlit / React), set up CI/CD, monitoring (Prometheus /
Grafana), and a model registry.
Phase 9 - Research Documentation (Week 22-24)
Write the thesis: literature review, method, experiments, ablations, ethics, limitations, future work. Include a
reproducibility statement and code/data release plan.
Phase 10 - Publication Strategy (Week 24-26)
Choose venue (workshop -> conference -> journal escalation), prepare camera-ready, release OSS + dataset + model
card, post on arXiv, and run a LinkedIn / blog launch.

-- 81 of 89 --

Project #25: State-Space Foundation Model for Indian Electricity Load
Phase 1 - Problem Understanding (Week 1-2)
Write the problem brief (1 page), the success metric (offline + business), the unit of analysis, the stakeholders, and the
regulatory / ethical constraints. Lock these with your guide before touching data.
Phase 2 - Data Collection (Week 2-4)
Acquire all datasets, document licences, write loaders, and store raw immutable copies. Build a data dictionary.
Phase 3 - Data Cleaning (Week 4-6)
De-duplicate, handle missingness with explicit policy, encode types, fix leakage, and build a single canonical interim
dataset. Write data-quality assertions (Great Expectations / pandera).
Phase 4 - EDA (Week 6-8)
Run univariate, bivariate, and temporal EDA; build the first dashboards; record 5-10 hypotheses with evidence.
Phase 5 - Feature Engineering (Week 8-10)
Build the feature store, with leakage tests, drift baselines, and a feature catalogue. Lock the train/val/test split.
Phase 6 - Model Building (Week 10-16)
Train baseline -> intermediate -> SOTA models, with experiment tracking (MLflow / Weights & Biases). Run 20+
experiments minimum and log all configs.
Phase 7 - Evaluation (Week 16-18)
Offline metrics + calibration + fairness + robustness; counterfactual or backtest evaluation; error analysis with a written
'failure modes' section.
Phase 8 - Deployment (Week 18-22)
Containerise, write inference API (FastAPI), build the UI (Streamlit / React), set up CI/CD, monitoring (Prometheus /
Grafana), and a model registry.
Phase 9 - Research Documentation (Week 22-24)
Write the thesis: literature review, method, experiments, ablations, ethics, limitations, future work. Include a
reproducibility statement and code/data release plan.
Phase 10 - Publication Strategy (Week 24-26)
Choose venue (workshop -> conference -> journal escalation), prepare camera-ready, release OSS + dataset + model
card, post on arXiv, and run a LinkedIn / blog launch.

-- 82 of 89 --

Project #53: Differentially Private Synthetic Tabular Data with TabDDPM
Phase 1 - Problem Understanding (Week 1-2)
Write the problem brief (1 page), the success metric (offline + business), the unit of analysis, the stakeholders, and the
regulatory / ethical constraints. Lock these with your guide before touching data.
Phase 2 - Data Collection (Week 2-4)
Acquire all datasets, document licences, write loaders, and store raw immutable copies. Build a data dictionary.
Phase 3 - Data Cleaning (Week 4-6)
De-duplicate, handle missingness with explicit policy, encode types, fix leakage, and build a single canonical interim
dataset. Write data-quality assertions (Great Expectations / pandera).
Phase 4 - EDA (Week 6-8)
Run univariate, bivariate, and temporal EDA; build the first dashboards; record 5-10 hypotheses with evidence.
Phase 5 - Feature Engineering (Week 8-10)
Build the feature store, with leakage tests, drift baselines, and a feature catalogue. Lock the train/val/test split.
Phase 6 - Model Building (Week 10-16)
Train baseline -> intermediate -> SOTA models, with experiment tracking (MLflow / Weights & Biases). Run 20+
experiments minimum and log all configs.
Phase 7 - Evaluation (Week 16-18)
Offline metrics + calibration + fairness + robustness; counterfactual or backtest evaluation; error analysis with a written
'failure modes' section.
Phase 8 - Deployment (Week 18-22)
Containerise, write inference API (FastAPI), build the UI (Streamlit / React), set up CI/CD, monitoring (Prometheus /
Grafana), and a model registry.
Phase 9 - Research Documentation (Week 22-24)
Write the thesis: literature review, method, experiments, ablations, ethics, limitations, future work. Include a
reproducibility statement and code/data release plan.
Phase 10 - Publication Strategy (Week 24-26)
Choose venue (workshop -> conference -> journal escalation), prepare camera-ready, release OSS + dataset + model
card, post on arXiv, and run a LinkedIn / blog launch.

-- 83 of 89 --

Project #47: Flood Risk Prediction using Hydrological + Satellite Data
Phase 1 - Problem Understanding (Week 1-2)
Write the problem brief (1 page), the success metric (offline + business), the unit of analysis, the stakeholders, and the
regulatory / ethical constraints. Lock these with your guide before touching data.
Phase 2 - Data Collection (Week 2-4)
Acquire all datasets, document licences, write loaders, and store raw immutable copies. Build a data dictionary.
Phase 3 - Data Cleaning (Week 4-6)
De-duplicate, handle missingness with explicit policy, encode types, fix leakage, and build a single canonical interim
dataset. Write data-quality assertions (Great Expectations / pandera).
Phase 4 - EDA (Week 6-8)
Run univariate, bivariate, and temporal EDA; build the first dashboards; record 5-10 hypotheses with evidence.
Phase 5 - Feature Engineering (Week 8-10)
Build the feature store, with leakage tests, drift baselines, and a feature catalogue. Lock the train/val/test split.
Phase 6 - Model Building (Week 10-16)
Train baseline -> intermediate -> SOTA models, with experiment tracking (MLflow / Weights & Biases). Run 20+
experiments minimum and log all configs.
Phase 7 - Evaluation (Week 16-18)
Offline metrics + calibration + fairness + robustness; counterfactual or backtest evaluation; error analysis with a written
'failure modes' section.
Phase 8 - Deployment (Week 18-22)
Containerise, write inference API (FastAPI), build the UI (Streamlit / React), set up CI/CD, monitoring (Prometheus /
Grafana), and a model registry.
Phase 9 - Research Documentation (Week 22-24)
Write the thesis: literature review, method, experiments, ablations, ethics, limitations, future work. Include a
reproducibility statement and code/data release plan.
Phase 10 - Publication Strategy (Week 24-26)
Choose venue (workshop -> conference -> journal escalation), prepare camera-ready, release OSS + dataset + model
card, post on arXiv, and run a LinkedIn / blog launch.

-- 84 of 89 --

9. Final Recommendations
   Top 5 Easiest Projects with Highest Impact
   bullet #6 Bayesian Marketing Mix Modeling (MMM) for Mid-Market Indian Brands - MMM with India priors - mostly Python +
   PyMC, no new compute infra, but high relevance.
   bullet #7 Churn Prevention with Causal Treatment Effect Estimation - Causal churn - existing libraries (EconML, CausalML)
   make this an honest 4-month sprint with strong placement signal.
   bullet #38 Aspect-Based Review Summarisation with LLM Distillation - ABSA distillation - well-defined, deterministic eval
   (ROUGE, FactCC), and rapid iteration.
   bullet #43 Cold Chain Pharma Logistics Monitoring with IoT + Anomaly Detection - Cold-chain anomaly detection - small
   data, edge demo, clear story.
   bullet #50 Public Transit Ridership Forecasting Post-Pandemic - Transit ridership forecasting - public GTFS data,
   off-the-shelf STGNNs.
   Why: tight scope + abundant tooling + small data + clear evaluation. Lower risk of timeline overrun.
   Top 5 Projects Most Likely to Get Placements
   bullet #9 Graph-Based Anti-Money Laundering (AML) on Transaction Networks - AML graph - tier-1 BFSI demand.
   bullet #10 Explainable Credit Scoring for Thin-File and First-Time Borrowers - Explainable credit - NBFC + BNPL + bank
   demand.
   bullet #12 Real-Time UPI Fraud Detection with Streaming Graph Features - UPI fraud streaming - NPCI + every Indian
   fintech.
   bullet #4 Probabilistic Demand Forecasting with Hierarchical Reconciliation - Probabilistic demand forecasting - retail,
   FMCG, pharma, energy.
   bullet #26 Urban Traffic Flow Forecasting using Spatio-Temporal Graph Transformers - Spatio-temporal traffic - ride-hailing,
   smart-city, last-mile.
   Why: these align with the specific tech and domains where Indian firms are aggressively hiring senior DS/ML talent.
   Top 5 Projects Most Likely to Get Published
   bullet #17 Multimodal Sepsis Early-Warning System using EHR + Vitals + Notes - Multimodal sepsis - MLHC / npj Digital
   Medicine.
   bullet #29 Hyperlocal Weather Nowcasting using Radar + Satellite Fusion - Nowcasting diffusion - NeurIPS-Climate / AAAI.
   bullet #53 Differentially Private Synthetic Tabular Data with TabDDPM - DP-TabDDPM - NeurIPS / PETS.
   bullet #51 Causal Discovery on Observational Healthcare Data - Causal discovery - NeurIPS-Causal / ICML.
   bullet #56 Federated Learning Framework for Cross-Hospital Models - FL across hospitals - MLHC / IEEE Big Data.
   Why: each has a clear methodological delta over recent SOTA and reproducible benchmarks.

-- 85 of 89 --

Top 5 Startup Opportunities
bullet #52 Data-Centric AI Quality Auditing Toolkit - Data-Centric AI auditing toolkit - SaaS for any ML team.
bullet #58 Decision Intelligence Platform with What-If Simulation - Decision Intelligence platform - whitespace post-BI
dashboards.
bullet #9 Graph-Based Anti-Money Laundering (AML) on Transaction Networks - AML graph - SaaS for tier-2/3 banks priced
out of NICE/Actimize.
bullet #1 Multi-Touch Attribution with Causal Uplift Modeling - Causal attribution - clear ROAS wedge for D2C and fintech.
bullet #12 Real-Time UPI Fraud Detection with Streaming Graph Features - Real-time UPI fraud - infra layer for fintech
ecosystem.
Why: each has a clear wedge, defensible IP, recurring revenue model, and a large Indian TAM.
Top 5 Projects Suitable for M.Tech Thesis
bullet #17 Multimodal Sepsis Early-Warning System using EHR + Vitals + Notes - Multimodal sepsis - depth across data +
method + clinical eval.
bullet #29 Hyperlocal Weather Nowcasting using Radar + Satellite Fusion - Nowcasting - mathematical rigour + societal
impact.
bullet #51 Causal Discovery on Observational Healthcare Data - Causal discovery - methodological depth.
bullet #4 Probabilistic Demand Forecasting with Hierarchical Reconciliation - Hierarchical forecasting - theory + practice
balance.
bullet #45 Predictive Crime Hotspot Modeling with Bias Auditing - Predictive policing with fairness audit - methodological +
ethical depth.
Why: each yields multiple thesis chapters (theory, method, experiments, ethics) and aligns with examiner expectations.
Top 5 Projects Suitable for Kaggle Competitions
bullet #4 Probabilistic Demand Forecasting with Hierarchical Reconciliation - M5, Walmart-like - many active competitions on
demand.
bullet #30 Cold-Start SKU Demand Forecasting with Time-Series Foundation Models - Cold-start - aligns with FMCG comps.
bullet #17 Multimodal Sepsis Early-Warning System using EHR + Vitals + Notes - Sepsis - PhysioNet challenges recur.
bullet #32 Crop Yield Forecasting from Satellite + Climate Data - Crop yield - regular Kaggle/Drivendata comps.
bullet #15 Synthetic Tabular Data Generation for Financial Privacy - Synthetic data - DataCebo and recurring privacy
challenges.
Why: competition-format data + leaderboards + community baselines accelerate learning and produce a portfolio asset.

-- 86 of 89 --

10. Career & Research Guidance
    Build in Public
    Treat the project as a public artifact. Open-source the code, push a clean README, push a one-page result
    blog, and write a short Twitter/LinkedIn thread when you ship. Hiring managers can read commits.
    Pair Strong Tech with Stakeholder Communication
    The best M.Tech projects ship with a 5-min Loom demo, a 1-page exec brief, and a dashboard for
    non-technical viewers. This compounds your hiring signal beyond raw model metrics.
    Mind the Reproducibility Bar
    For publication-quality work, fix seeds, log configs, share a Conda/Docker env, and publish a reproducibility
    statement. Reviewers reject otherwise solid papers when reproducibility is weak.
    Choose a Vertical, Not Just a Method
    Recruiters increasingly want vertical depth (BFSI, healthcare, energy). Picking a project tied to a vertical
    compounds interview value vs picking a method-only project.
    Plan the Paper from Day Zero
    Pick a target venue early. Read the last 3 years of accepted papers in that venue. Mirror their structure. Build
    your experiments to answer the questions reviewers will ask.
    Ethics & Fairness Are Mandatory, Not Optional
    Especially for credit, policing, mental-health, hiring projects. A fairness/ethics section in your thesis is
    increasingly expected by examiners and reviewers alike.
    Negotiate Compute Early
    If your project needs GPUs, request institutional compute or Kaggle / Colab Pro / GCP credits in week 1, not
    month 5. Many M.Tech projects fail purely on compute deadlines.
    Maintain a Lab Notebook
    Daily 5-line notes (what you tried, what worked, what failed, next step) become your thesis chapter draft and
    a discipline that hiring managers value.

-- 87 of 89 --

11. References & Reading List
    A curated bibliography of papers, benchmarks, and OSS repositories underpinning the project ideas above.
    Read 2-3 per project from this list before scoping.
1. Vaswani et al. 2017. Attention Is All You Need. NeurIPS.
1. Devlin et al. 2019. BERT: Pre-training of Deep Bidirectional Transformers. NAACL.
1. Salinas et al. 2020. DeepAR: Probabilistic Forecasting with Autoregressive RNNs. International Journal of Forecasting.
1. Lim et al. 2021. Temporal Fusion Transformers for Interpretable Multi-Horizon Forecasting. Int. J. Forecasting.
1. Rangapuram et al. 2021. End-to-End Learning of Coherent Probabilistic Forecasts for Hierarchical Time Series. ICML.
1. Ansari et al. 2024. Chronos: Learning the Language of Time Series. arXiv:2403.07815.
1. Das et al. 2024. A Decoder-Only Foundation Model for Time-Series Forecasting (TimesFM). ICML.
1. Woo et al. 2024. Unified Training of Universal Time Series Forecasting Transformers (Moirai). ICML.
1. Kotelnikov et al. 2023. TabDDPM: Modelling Tabular Data with Diffusion Models. ICML.
1. Xu et al. 2019. Modeling Tabular Data using Conditional GAN (CTGAN). NeurIPS.
1. Hollmann et al. 2023. TabPFN: A Transformer that Solves Small Tabular Classification Problems in a Second. ICLR.
1. Zhu et al. 2024. XTab: Cross-table Pretraining for Tabular Transformers. ICML.
1. McMahan et al. 2017. Communication-Efficient Learning of Deep Networks from Decentralized Data (FedAvg).
   AISTATS.
1. Li et al. 2020. Federated Optimization in Heterogeneous Networks (FedProx). MLSys.
1. Abadi et al. 2016. Deep Learning with Differential Privacy. CCS.
1. Shokri et al. 2017. Membership Inference Attacks Against Machine Learning Models. IEEE S&P.
1. Athey, Wager. 2019. Generalized Random Forests. Annals of Statistics.
1. Kunzel et al. 2019. Meta-learners for Estimating Heterogeneous Treatment Effects. PNAS.
1. Pearl 2009. Causality: Models, Reasoning, and Inference. Cambridge.
1. Zheng et al. 2018. DAGs with NO TEARS: Continuous Optimization for Structure Learning. NeurIPS.
1. Kool et al. 2019. Attention, Learn to Solve Routing Problems! ICLR.
1. Kwon et al. 2020. POMO: Policy Optimization with Multiple Optima for Routing Problems. NeurIPS.
1. Li et al. 2018. Diffusion Convolutional Recurrent Neural Network (DCRNN). ICLR.
1. Wu et al. 2019. Graph WaveNet for Deep Spatial-Temporal Graph Modeling. IJCAI.
1. Liu et al. 2023. PDFormer: Propagation Delay-aware Dynamic Long-range Transformer for Traffic Flow. AAAI.
1. Zhang et al. 2018. DeepLOB: Deep Convolutional Neural Networks for Limit Order Books. IEEE TSP.
1. Sirignano, Cont. 2019. Universal features of price formation in financial markets. Quant. Finance.
1. Weber et al. 2019. Anti-Money Laundering in Bitcoin. KDD Workshop.
1. Cardoso et al. 2022. LaundroGraph: Self-Supervised Graph Representation Learning for AML.
1. Goh et al. 2021. The Accuracy of the Epic Sepsis Prediction Model. JAMA Internal Medicine.
1. Henry et al. 2015. A targeted real-time early warning score (TREWScore) for septic shock. Science Translational
   Medicine.
1. Caron et al. 2021. Emerging Properties in Self-Supervised Vision Transformers (DINO). ICCV.
1. Oquab et al. 2024. DINOv2: Learning Robust Visual Features without Supervision. TMLR.
1. Sonderby et al. 2020. MetNet: A Neural Weather Model for Precipitation Forecasting. arXiv.
1. Ravuri et al. 2021. Skilful precipitation nowcasting using deep generative models of radar (DGMR). Nature.

-- 88 of 89 --

36. Raissi et al. 2019. Physics-informed neural networks (PINNs). Journal of Computational Physics.
37. Nearing et al. 2024. Global prediction of extreme floods in ungauged watersheds. Nature.
38. Agarwal et al. 2021. Neural Additive Models. NeurIPS.
39. Mothilal et al. 2020. Explaining Machine Learning Classifiers through Diverse Counterfactual Explanations (DiCE).
    FAccT.
40. Lundberg, Lee. 2017. A Unified Approach to Interpreting Model Predictions (SHAP). NeurIPS.
41. Ribeiro et al. 2016. 'Why Should I Trust You?' (LIME). KDD.
42. Verbeke et al. 2014. Profit Driven Decision Trees for Churn Prediction. EJOR.
43. Diemert et al. 2018. A Large Scale Benchmark for Uplift Modeling (Criteo Uplift). KDD-AdKDD.
44. Hawkes 1971. Spectra of some self-exciting and mutually exciting point processes. Biometrika.
45. Doshi et al. 2024. IndicBERT v2: a multilingual encoder for Indian languages. ACL.
46. Joshi et al. 2020. IndicNLPSuite. EMNLP-Findings.
47. FATF 2024 Reports on AML Trends; RBI 2023 Digital Lending Guidelines.
48. Gartner 2024. Top Strategic Technology Trends.
49. McKinsey 2023. The State of AI; The state of pricing.
50. Deloitte 2024. State of Generative AI in the Enterprise.
51. Andrew Ng 2021. Data-Centric AI Resource Hub. https://datacentricai.org/
52. Papers With Code: paperswithcode.com - benchmarks and leaderboards across most topics above.
    --- End of Report ---
    Prepared as a senior-advisory deliverable; opinions and rankings are subjective heuristics calibrated from Indian DS
    hiring patterns and current research trends. Final project choice should be discussed with your academic advisor.

-- 89 of 89 --
