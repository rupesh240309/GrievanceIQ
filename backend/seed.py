"""Synthetic demonstration dataset for GrievanceIQ.

Generates 120+ complaints across the five districts and six categories. The
records are deliberately written as *near-duplicate variants* of recurring
issues so the TF-IDF similarity engine and root-cause clustering have genuine
signal to find. Every row is flagged ``is_synthetic=True`` and surfaced as
synthetic demonstration data in the UI.

Run:  python -m seed          (inside backend/, with the venv active)
      python -m seed --reset  (wipe complaints+recommendations first)
"""
from __future__ import annotations

import argparse
import json
import random
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete

from ai.corpus import DEPARTMENT_MAP
from database import Base, SessionLocal, engine
from models import (
    AIAnalysis,
    AuditLog,
    Complaint,
    ComplaintHistory,
    Recommendation,
    SimilarityReview,
    User,
    UserRole,
    utcnow,
)
from security import hash_password
from config import settings

random.seed(42)

LOCALITIES: dict[str, list[str]] = {
    "Bhopal": ["Karond", "Bairagarh", "Kolar Road", "Ayodhya Bypass", "Shahpura", "MP Nagar", "Govindpura"],
    "Indore": ["Vijay Nagar", "Palasia", "Rajwada", "Sudama Nagar", "Bicholi Mardana", "Khajrana"],
    "Jabalpur": ["Napier Town", "Wright Town", "Adhartal", "Vijay Nagar Jabalpur", "Karmeta", "Gwarighat"],
    "Chhindwara": ["Chhindwara City", "Parasia", "Amarwara", "Pandhurna", "Sausar"],
    "Seoni": ["Seoni City", "Barghat", "Keolari", "Lakhnadon", "Ghansaur"],
}

# Recurring issue blueprints. Each entry produces several variant complaints,
# which is exactly the pattern the clustering engine must rediscover.
ISSUE_BLUEPRINTS: list[dict] = [
    # ---------------- Water Supply ----------------
    {
        "category": "Water Supply",
        "district": "Bhopal",
        "locality": "Karond",
        "count": 6,
        "priority": "High",
        "titles": [
            "No water supply in Karond colony for five days",
            "Water supply stopped again in Karond since Monday",
            "Karond residents without water for the fifth consecutive day",
            "Dry taps in Karond, tanker supply not reaching our street",
            "Karond water supply failure continues, families buying tankers",
            "Third week of irregular water supply in Karond ward",
        ],
        "body": [
            "There has been no water supply in the Karond colony for the last five days. The overhead tank is empty and the pipeline pressure is zero. Families are purchasing tanker water at high cost and the municipal helpline gives no timeline.",
            "Water supply in Karond has stopped again since Monday morning. Taps are completely dry, the storage tank in the colony is empty, and residents are forced to buy tanker water from private suppliers at inflated rates.",
            "For the fifth consecutive day there is no water in Karond. The valve operator says the line is under repair but no work has started. Women and elderly residents are carrying water from a distant public tap.",
            "Our street in Karond has dry taps for a week. The tanker that is supposed to supply the colony does not arrive, and when it does the driver demands money. No official schedule has been published.",
            "The Karond water supply has failed again. Pressure is zero throughout the day and the overhead tank has not been filled since last Thursday. We request the water works department to restore supply immediately.",
            "This is the third week of irregular supply in the Karond ward. Some days water comes for ten minutes at midnight, most days there is none. The pipeline needs urgent inspection.",
        ],
    },
    {
        "category": "Water Supply",
        "district": "Indore",
        "locality": "Vijay Nagar",
        "count": 5,
        "priority": "Critical",
        "titles": [
            "Contaminated water supply in Vijay Nagar, children falling sick",
            "Muddy and smelly water from taps in Vijay Nagar",
            "Sewage mixing with drinking water line in Vijay Nagar",
            "Dirty water supply causing stomach infections in Vijay Nagar",
            "Water contamination in Vijay Nagar colony, urgent testing needed",
        ],
        "body": [
            "The water coming from the taps in Vijay Nagar is muddy and smells like sewage. At least six children in the lane have fallen sick with stomach infections. We suspect the drinking water line is mixing with the drainage line and request urgent testing.",
            "For four days the tap water in Vijay Nagar is brown and smelly. Residents are filtering it twice and still it smells. Two families have taken children to hospital with vomiting and loose motion.",
            "Sewage water appears to be entering the drinking water pipeline in Vijay Nagar. The water is dark and has a foul odour. Please test the supply and repair the leaking joint immediately.",
            "Dirty contaminated water is being supplied in Vijay Nagar. Several residents are complaining of stomach pain and fever. The overhead tank appears to be un cleaned for years.",
            "Water contamination is a serious health risk in Vijay Nagar. The colour and smell clearly indicate sewage mixing. We request an immediate sample test and public advisory.",
        ],
    },
    {
        "category": "Water Supply",
        "district": "Chhindwara",
        "locality": "Parasia",
        "count": 4,
        "priority": "High",
        "titles": [
            "Burst pipeline wasting drinking water in Parasia",
            "Pipeline leakage on main road in Parasia not repaired",
            "Huge water leakage from broken pipeline in Parasia",
            "Water pipeline burst in Parasia, road also damaged",
        ],
        "body": [
            "A drinking water pipeline has burst near the main road in Parasia and thousands of litres of water are flowing onto the street every hour. The leakage has been visible for three days and no repair team has arrived.",
            "The main pipeline in Parasia is leaking continuously and the road surface has started caving in. Water is being wasted while nearby households receive no supply at all.",
            "A broken pipeline in Parasia is discharging water on the road since Tuesday. Residents have informed the sub divisional office twice but no action has been taken.",
            "Water pipeline burst at the Parasia bus stand junction. The leakage is damaging the road and wasting drinking water. Request immediate repair and road restoration.",
        ],
    },
    # ---------------- Electricity ----------------
    {
        "category": "Electricity",
        "district": "Bhopal",
        "locality": "Bairagarh",
        "count": 5,
        "priority": "Critical",
        "titles": [
            "Transformer burnt in Bairagarh, locality in darkness",
            "No power in Bairagarh after transformer failure",
            "Bairagarh transformer not replaced for four days",
            "Frequent power cuts and burnt transformer in Bairagarh",
            "Bairagarh colony without electricity since Saturday",
        ],
        "body": [
            "The distribution transformer in Bairagarh burnt out on Saturday night and the entire locality has been without electricity since then. Around two hundred households are affected. The electricity board has not given any restoration timeline.",
            "There is no power in Bairagarh because the transformer failed. Three days have passed and the replacement has not arrived. Children cannot study at night and food in refrigerators is spoiling.",
            "The transformer in our lane at Bairagarh is burnt and has not been replaced for four days. We have filed two complaints at the sub division office with no result.",
            "Frequent power cuts in Bairagarh have now turned into a total outage. The transformer was making a loud noise for a week before it failed, and nobody from the electricity department inspected it.",
            "Bairagarh colony has been without electricity since Saturday after the transformer burnt. Small shops have closed and the water pump cannot run. Request urgent replacement.",
        ],
    },
    {
        "category": "Electricity",
        "district": "Jabalpur",
        "locality": "Adhartal",
        "count": 4,
        "priority": "High",
        "titles": [
            "Low voltage damaging appliances in Adhartal",
            "Voltage fluctuation burning refrigerators in Adhartal",
            "Severe voltage problem in Adhartal since last month",
            "Fluctuating power supply damaging electronics in Adhartal",
        ],
        "body": [
            "The voltage in Adhartal drops very low in the evening and spikes suddenly at night. Two refrigerators and a television have already burnt in our lane. The supply needs a stabiliser inspection and transformer load audit.",
            "Voltage fluctuation in Adhartal is damaging household appliances. Fans run very slowly in the evening and then there is a sudden surge that has burnt a cooler motor.",
            "Severe low voltage problem in Adhartal for the last month. The electricity board says the transformer is overloaded but no augmentation work has started.",
            "Power supply in Adhartal fluctuates violently every evening. LED bulbs and a washing machine have failed. Request a voltage audit of the feeder.",
        ],
    },
    {
        "category": "Electricity",
        "district": "Seoni",
        "locality": "Seoni City",
        "count": 4,
        "priority": "High",
        "titles": [
            "Streetlights not working on Seoni main road",
            "Dark main road in Seoni, streetlights off for two weeks",
            "Streetlight failure on Seoni City main road",
            "Seoni main road streetlights out, unsafe at night",
        ],
        "body": [
            "The streetlights on the Seoni main road have not been working for two weeks. The stretch near the bus stand is completely dark at night and it feels unsafe for women and elderly people walking home.",
            "Streetlights on the Seoni City main road are off since the last fortnight. Two minor accidents have happened in the dark. The municipal corporation and electricity board both deny responsibility.",
            "The entire main road in Seoni City is dark because the streetlights are not functioning. We request immediate repair of the light poles and a timer check.",
            "Streetlight failure is a safety risk on the Seoni main road. The poles are there but none of the lamps are lit after sunset. Please restore lighting urgently.",
        ],
    },
    # ---------------- Roads ----------------
    {
        "category": "Roads",
        "district": "Indore",
        "locality": "Sudama Nagar",
        "count": 5,
        "priority": "High",
        "titles": [
            "Deep potholes on Sudama Nagar road causing accidents",
            "Road full of potholes in Sudama Nagar after rain",
            "Sudama Nagar main road damaged, two wheelers skidding",
            "Pothole-ridden road in Sudama Nagar needs urgent repair",
            "Dangerous potholes on Sudama Nagar stretch",
        ],
        "body": [
            "The main road in Sudama Nagar has developed deep potholes after the rain. Two two-wheeler riders have already fallen in the last week. Water collects in the pits and it is impossible to see their depth at night.",
            "The road in Sudama Nagar is full of potholes and has become dangerous for two wheelers. During rain the pits fill with water and vehicles skid. Request immediate patch work.",
            "Sudama Nagar main road is badly damaged with potholes for almost one kilometre. School buses are avoiding the route. The contractor who built it last year has not returned for repairs.",
            "Pothole-ridden road in Sudama Nagar is causing daily accidents. We have complained three times to the municipal ward office with photographs and no work has started.",
            "Dangerous potholes have appeared on the Sudama Nagar stretch again this monsoon. The same road was repaired only eight months ago, which suggests poor material quality.",
        ],
    },
    {
        "category": "Roads",
        "district": "Chhindwara",
        "locality": "Amarwara",
        "count": 4,
        "priority": "Medium",
        "titles": [
            "Road dug for pipeline work not restored in Amarwara",
            "Amarwara road left open after pipeline digging",
            "Pipeline work damaged Amarwara road and no repair",
            "Unrestored road trench in Amarwara causing dust",
        ],
        "body": [
            "The road in Amarwara was dug up for a water pipeline project last year and has still not been restored. The trench is filled with rubble and dust blows into houses all day. Vehicles have to take a long detour.",
            "Pipeline digging has destroyed the Amarwara road. The department closed the work but never restored the surface. During rain the trench becomes a mud pit.",
            "Amarwara road was opened for pipeline work and left unrepaired for months. Dust and noise are affecting the shops. Request restoration of the road at the earliest.",
            "The unrestored road trench in Amarwara is an accident risk at night. No barricades or lighting have been placed. Please complete the restoration work.",
        ],
    },
    {
        "category": "Roads",
        "district": "Jabalpur",
        "locality": "Wright Town",
        "count": 3,
        "priority": "Medium",
        "titles": [
            "Footpath broken and encroached in Wright Town",
            "Broken footpath in Wright Town forces pedestrians on road",
            "Wright Town footpath unusable due to shops and damage",
        ],
        "body": [
            "The footpath in Wright Town is broken at several places and shopkeepers have occupied the remaining width. Pedestrians, including school children, are forced to walk on the main carriageway.",
            "The footpath in Wright Town is unusable. Tiles are missing, manhole covers are broken and vendors occupy most of the space. Elderly people cannot walk safely.",
            "Wright Town footpath is in a damaged condition with encroachments. Request repair and clearance so pedestrians get a safe walking path.",
        ],
    },
    # ---------------- Sanitation ----------------
    {
        "category": "Sanitation",
        "district": "Bhopal",
        "locality": "Shahpura",
        "count": 6,
        "priority": "High",
        "titles": [
            "Garbage not collected in Shahpura for eight days",
            "Waste piling up in Shahpura, no collection",
            "Shahpura garbage collection stopped, foul smell",
            "Uncollected garbage in Shahpura causing health issues",
            "Shahpura ward garbage van not arriving",
            "Garbage dump growing in Shahpura residential lane",
        ],
        "body": [
            "Garbage has not been collected from the Shahpura ward for eight days. Waste is piling up at the street corner, stray dogs are tearing the bags and there is a foul smell. Dengue and mosquito risk is increasing.",
            "Waste is piling up in Shahpura because the collection van has not come. The corner near the temple has become an open dump. Residents are afraid of disease.",
            "Garbage collection in Shahpura has stopped completely. Sweepers say the vehicle is under repair, which has been the explanation for over a week now.",
            "Uncollected garbage in Shahpura is causing health problems. Flies and mosquitoes have increased and children are falling sick. Request immediate collection and disinfection.",
            "The garbage van for Shahpura ward has not arrived for seven days. The bins are overflowing and waste is spreading onto the road.",
            "A garbage dump is growing in the Shahpura residential lane. It has not been cleared for over a week and the smell is unbearable in the evenings.",
        ],
    },
    {
        "category": "Sanitation",
        "district": "Seoni",
        "locality": "Barghat",
        "count": 4,
        "priority": "Critical",
        "titles": [
            "Open drain overflowing in Barghat market",
            "Sewage overflow entering shops in Barghat",
            "Blocked drain causing sewage flood in Barghat",
            "Drain overflow in Barghat market, health hazard",
        ],
        "body": [
            "The open drain near the Barghat market is overflowing with sewage water that is entering nearby shops. Customers have stopped coming and the smell is unbearable. The drain appears to be blocked with silt.",
            "Sewage water is overflowing from the drain in the Barghat market and flooding the shop fronts. Two shopkeepers have closed for the week. Request immediate desilting.",
            "The drain in Barghat is blocked and sewage is spreading on the road. Children are walking through the contaminated water. This is a serious health hazard.",
            "Drain overflow in the Barghat market area has continued for five days. The municipal staff have not visited. We request urgent cleaning of the drainage line.",
        ],
    },
    {
        "category": "Sanitation",
        "district": "Indore",
        "locality": "Khajrana",
        "count": 4,
        "priority": "High",
        "titles": [
            "Mosquito breeding in stagnant water near Khajrana school",
            "Stagnant water and dengue risk near Khajrana",
            "Waterlogging near Khajrana school breeding mosquitoes",
            "Standing water around Khajrana school after rain",
        ],
        "body": [
            "Stagnant water has been lying near the Khajrana school for two weeks and mosquitoes are breeding heavily. Two dengue cases have been reported in the neighbourhood. Fogging has not been done this season.",
            "Water is standing near the Khajrana school compound and has become a mosquito breeding ground. Parents are worried about dengue and malaria. Request immediate drainage and fogging.",
            "Waterlogging near the Khajrana school is not clearing after the rain. Children walk through it and there is a strong risk of dengue. Please arrange pumping and anti-larval spraying.",
            "Standing water around the Khajrana school has turned green with algae. Mosquitoes are swarming in the evening. The area needs urgent fogging and drainage correction.",
        ],
    },
    # ---------------- Healthcare ----------------
    {
        "category": "Healthcare",
        "district": "Chhindwara",
        "locality": "Chhindwara City",
        "count": 5,
        "priority": "Critical",
        "titles": [
            "No doctor at Chhindwara primary health centre",
            "PHC Chhindwara has no doctor for five days",
            "Doctor absent from Chhindwara health centre",
            "Chhindwara PHC open without medical staff",
            "Patients turned away from Chhindwara PHC",
        ],
        "body": [
            "There has been no doctor at the Chhindwara primary health centre for the last five days. Patients arrive in the morning and are turned away by the staff. There is only one nurse on duty who cannot prescribe treatment.",
            "The PHC in Chhindwara City has no doctor for five days. Pregnant women and elderly patients are being sent to the district hospital, which is over twenty kilometres away.",
            "The doctor is absent from the Chhindwara health centre and no substitute has been posted. Villagers are depending on a private chemist who is selling medicines without prescription.",
            "The Chhindwara PHC is open but has no medical staff. The doctor position has been vacant for over a week and the register shows no attendance. Request immediate deputation.",
            "Patients are being turned away from the Chhindwara primary health centre because no doctor is available. Emergency cases have no option except the district hospital.",
        ],
    },
    {
        "category": "Healthcare",
        "district": "Seoni",
        "locality": "Lakhnadon",
        "count": 3,
        "priority": "High",
        "titles": [
            "Essential medicines out of stock at Lakhnadon hospital",
            "No medicines in Lakhnadon PHC since last week",
            "Lakhnadon health centre medicine stock exhausted",
        ],
        "body": [
            "The government health centre in Lakhnadon has run out of essential medicines including paracetamol, ORS and antibiotics. Patients are being asked to buy medicines from outside at full price.",
            "No medicines are available in the Lakhnadon PHC since last week. The pharmacist says the stock indent was not approved. Poor patients cannot afford private chemists.",
            "Medicine stock at the Lakhnadon health centre is exhausted. Even basic tablets are unavailable and the cold chain box for vaccines is not working properly.",
        ],
    },
    {
        "category": "Healthcare",
        "district": "Jabalpur",
        "locality": "Napier Town",
        "count": 3,
        "priority": "High",
        "titles": [
            "Ambulance service unavailable in Napier Town",
            "No ambulance response in Napier Town at night",
            "Ambulance delay in Napier Town risking lives",
        ],
        "body": [
            "The ambulance service does not respond in Napier Town at night. A patient had to be taken to hospital in a private car after waiting for more than forty minutes. The emergency number rings without answer.",
            "There is no ambulance response in Napier Town during the night shift. The driver says only one vehicle is available for the entire zone. This is risking lives in emergencies.",
            "Ambulance delay in Napier Town is a serious problem. Last week an accident victim waited half an hour on the road. Request an additional ambulance for the zone.",
        ],
    },
    # ---------------- Public Distribution ----------------
    {
        "category": "Public Distribution",
        "district": "Bhopal",
        "locality": "Govindpura",
        "count": 5,
        "priority": "High",
        "titles": [
            "Ration shop giving less quantity in Govindpura",
            "Fair price shop short-weighting in Govindpura",
            "Govindpura dealer giving underweight ration",
            "Less wheat and rice at Govindpura ration shop",
            "Govindpura PDS shop shortfall in entitlement",
        ],
        "body": [
            "The fair price shop in Govindpura is giving less than the entitled quota of wheat and rice. The dealer refuses to weigh the grain and says the stock is short. Many families have received only half of the card entitlement.",
            "The ration shop in Govindpura is short-weighting the monthly allocation. When asked to weigh the bags the dealer becomes aggressive. We request an inspection and machine verification.",
            "The Govindpura dealer is giving underweight ration consistently for three months. The biometric machine is switched off and entries are made manually.",
            "Less wheat and rice are being given at the Govindpura ration shop than the card entitlement. The dealer claims a supply shortfall from the godown, but no notice has been displayed.",
            "The PDS shop in Govindpura shows a shortfall in entitlement every month. Card holders are being told to accept whatever is given or leave.",
        ],
    },
    {
        "category": "Public Distribution",
        "district": "Chhindwara",
        "locality": "Pandhurna",
        "count": 4,
        "priority": "High",
        "titles": [
            "Ration card deleted without notice in Pandhurna",
            "Pandhurna ration cards suspended from system",
            "Ration card automatically cancelled in Pandhurna",
            "Pandhurna card holders removed from PDS list",
        ],
        "body": [
            "Several ration cards in Pandhurna have been deleted from the system without any notice. Families discovered this when they went to collect grain and the biometric machine showed no entitlement. No reason has been communicated.",
            "Ration cards in Pandhurna are being suspended from the PDS system without informing the card holders. At least twenty families in our lane are affected.",
            "My ration card in Pandhurna was automatically cancelled. There is no pending verification and no notice was served. The tehsil office is not giving a clear answer.",
            "Card holders in Pandhurna have been removed from the PDS list. Elderly people who depend entirely on the monthly quota are facing severe difficulty.",
        ],
    },
    {
        "category": "Public Distribution",
        "district": "Seoni",
        "locality": "Keolari",
        "count": 3,
        "priority": "Medium",
        "titles": [
            "Ration shop closed on distribution dates in Keolari",
            "Keolari PDS shop not opening on announced day",
            "Fair price shop shut during distribution in Keolari",
        ],
        "body": [
            "The fair price shop in Keolari does not open on the announced distribution dates. Families wait outside for hours and the dealer arrives only on random days. Many people have missed their monthly quota.",
            "The Keolari PDS shop remains closed on the days announced for distribution. The contact number on the board is switched off. We request strict action against the dealer.",
            "The fair price shop in Keolari is shut during the distribution window. There is no notice on the shutter and no alternate arrangement has been made.",
        ],
    },
    # ---------------- Additional spread for analytics depth ----------------
    {
        "category": "Water Supply",
        "district": "Jabalpur",
        "locality": "Karmeta",
        "count": 3,
        "priority": "Medium",
        "titles": [
            "Water pressure very low in Karmeta upper floors",
            "Low water pressure in Karmeta colony",
            "Upper floor families in Karmeta get no water",
        ],
        "body": [
            "Water pressure in Karmeta is extremely low and families on the upper floors do not get any water in their storage tanks. Supply comes for twenty minutes at very low pressure.",
            "Low water pressure in the Karmeta colony means only ground floor taps work. Residents have installed booster pumps, which further reduces pressure for others.",
            "Upper floor families in Karmeta get no water because the pressure is too low to reach the tank. Request a pressure test and line upgrade.",
        ],
    },
    {
        "category": "Electricity",
        "district": "Indore",
        "locality": "Bicholi Mardana",
        "count": 3,
        "priority": "Medium",
        "titles": [
            "Wrong electricity bill in Bicholi Mardana",
            "Inflated electricity bill in Bicholi Mardana",
            "Electricity meter not read in Bicholi Mardana",
        ],
        "body": [
            "The electricity bill for our connection in Bicholi Mardana shows an inflated reading. The meter was not read for three months and then an average was billed at a higher slab.",
            "Our electricity bill in Bicholi Mardana is wrong. The reading does not match the meter and the office is not correcting it despite two written complaints.",
            "The electricity meter in Bicholi Mardana has not been read for months. Bills are being generated on average and pushing us into a higher tariff slab.",
        ],
    },
    {
        "category": "Sanitation",
        "district": "Chhindwara",
        "locality": "Sausar",
        "count": 3,
        "priority": "Medium",
        "titles": [
            "Public toilet unclean in Sausar bus stand",
            "No water in Sausar public toilet",
            "Sausar bus stand toilet unusable",
        ],
        "body": [
            "The public toilet at the Sausar bus stand is filthy and has no water supply. Nobody has cleaned it for several days and passengers are forced to use the open ground.",
            "There is no water in the Sausar public toilet and the floor is flooded with waste. Women passengers have no usable facility at the bus stand.",
            "The Sausar bus stand toilet is unusable. The caretaker is absent and the contractor has not been paid, so cleaning has stopped.",
        ],
    },
    {
        "category": "Roads",
        "district": "Seoni",
        "locality": "Ghansaur",
        "count": 3,
        "priority": "High",
        "titles": [
            "Damaged bridge near Ghansaur unsafe for traffic",
            "Bridge railing broken in Ghansaur",
            "Old bridge near Ghansaur needs repair",
        ],
        "body": [
            "The bridge near Ghansaur has damaged railings and a cracked deck. Heavy vehicles continue to pass over it and pedestrians are afraid to cross. It needs an immediate structural inspection.",
            "The railing of the bridge near Ghansaur is broken at two places. At night there is no lighting and a fall from the deck is a real risk.",
            "The old bridge near Ghansaur is in a poor condition and needs repair. During the last monsoon the approach road was washed away.",
        ],
    },
]

# Individual (non-recurring) complaints to give the analytics a realistic spread.
SINGLE_ISSUES: list[dict] = [
    ("Water Supply", "Bhopal", "MP Nagar", "Tanker supply not reaching MP Nagar office area",
     "The municipal tanker that supplies drinking water to the MP Nagar office area has not arrived for three days. Offices are arranging packaged water at their own cost.", "Medium"),
    ("Water Supply", "Indore", "Palasia", "Borewell hand pump broken in Palasia slum",
     "The borewell hand pump serving the Palasia slum is broken since last month. Women have to walk more than a kilometre for water. The repair request is pending with the ward office.", "High"),
    ("Water Supply", "Seoni", "Seoni City", "Overhead tank not cleaned for two years",
     "The overhead water tank supplying the Seoni City ward has not been cleaned for two years. Algae is visible when the lid is opened and the water has an unusual taste.", "Medium"),
    ("Electricity", "Bhopal", "Kolar Road", "Loose live wire hanging near Kolar Road school",
     "A live electric wire is hanging loose over the gate of the school on Kolar Road. Children pass under it every day. This is an immediate electrocution risk and needs urgent attention.", "Critical"),
    ("Electricity", "Chhindwara", "Chhindwara City", "New electricity connection pending four months",
     "The application for a new electricity connection in Chhindwara City has been pending for four months. The file moves between the sub division and the section office with no resolution.", "Medium"),
    ("Electricity", "Jabalpur", "Gwarighat", "Power cuts during every thunderstorm in Gwarighat",
     "Power supply fails during every thunderstorm in Gwarighat. The poles are old and leaning over the road, and the feeder trips repeatedly in light rain.", "High"),
    ("Roads", "Bhopal", "Ayodhya Bypass", "Speed breakers removed on school road",
     "The speed breakers on the road in front of the school on Ayodhya Bypass have been removed during resurfacing and not rebuilt. Speeding vehicles are endangering children at the gate.", "High"),
    ("Roads", "Indore", "Rajwada", "Road repairs abandoned midway near Rajwada",
     "Road repair work near Rajwada started six months ago and was abandoned halfway. The partially excavated stretch is dangerous and no barricades have been placed.", "High"),
    ("Roads", "Jabalpur", "Karmeta", "No tar layer on Karmeta link road",
     "The Karmeta link road has no tar layer for almost two kilometres. During rain it becomes a mud track and ambulances cannot reach the colony.", "Medium"),
    ("Sanitation", "Bhopal", "Karond", "Dead animal not removed from Karond roadside",
     "A dead animal has been lying at the Karond roadside since yesterday. The smell is unbearable and it is a public health risk. The sanitation wing has not responded.", "High"),
    ("Sanitation", "Indore", "Rajwada", "Community dustbin broken near Rajwada",
     "The community dustbin near Rajwada is broken and garbage is spread across the road. Stray dogs are tearing the bags and the waste is blowing into shops.", "Medium"),
    ("Sanitation", "Jabalpur", "Vijay Nagar Jabalpur", "No public toilet in Vijay Nagar slum",
     "There is no public toilet facility in the Vijay Nagar slum area of Jabalpur. Women face severe difficulties especially after dark. Request construction of a community toilet.", "High"),
    ("Sanitation", "Seoni", "Lakhnadon", "Sweepers absent from Lakhnadon ward",
     "Sweepers have not come to the Lakhnadon ward for a week. Streets are full of litter and the markets look unhygienic. An attendance audit is requested.", "Medium"),
    ("Healthcare", "Bhopal", "Govindpura", "Hospital ward has no clean bedsheets",
     "The government hospital ward in Govindpura has no clean bedsheets and the attached bathroom is not cleaned regularly. Patients' families are arranging their own linen.", "Medium"),
    ("Healthcare", "Indore", "Vijay Nagar", "Ambulance service missing in Vijay Nagar zone",
     "The ambulance service is missing from the Vijay Nagar zone during peak hours. The single vehicle available is often at another hospital and response takes more than an hour.", "High"),
    ("Healthcare", "Jabalpur", "Adhartal", "Oxygen equipment not working at Adhartal health centre",
     "The oxygen equipment at the Adhartal health centre is not working. Critical patients are being referred to the district hospital, which delays treatment.", "Critical"),
    ("Healthcare", "Seoni", "Barghat", "Vaccination facility missing at Barghat anganwadi",
     "The anganwadi centre in Barghat has no vaccination facility and the cold chain box is not working. Mothers are travelling to the block headquarters for routine immunisation.", "Medium"),
    ("Public Distribution", "Indore", "Palasia", "Dealer selling rice in open market",
     "The fair price shop dealer in Palasia is selling rice in the open market and opens the shop only two days a month. Card holders are unable to collect their entitlement.", "High"),
    ("Public Distribution", "Jabalpur", "Wright Town", "Biometric machine not working at ration shop",
     "The biometric machine at the Wright Town ration shop is not working, so card holders cannot get their grain. The dealer says no alternative authentication has been provided.", "High"),
    ("Public Distribution", "Bhopal", "MP Nagar", "No PDS shop within three kilometres",
     "There is no PDS shop within three kilometres of the MP Nagar settlement. Elderly residents have to travel by auto to another ward to collect their monthly ration.", "Medium"),
    ("Public Distribution", "Seoni", "Ghansaur", "Kerosene allocation not reaching card holders",
     "The kerosene allocation for Ghansaur card holders is not reaching them. The dealer takes money for making entries and the actual kerosene is not supplied.", "Medium"),
    ("Water Supply", "Indore", "Bicholi Mardana", "Water supply schedule not followed",
     "The water supply schedule for Bicholi Mardana is not followed. Supply is announced for morning hours but actually arrives late at night, which wastes hours of waiting.", "Medium"),
    ("Electricity", "Seoni", "Barghat", "Long power cuts during examinations in Barghat",
     "Long power cuts are happening in Barghat during the examination season. Students are unable to study and coaching centres have no backup. A schedule should be published.", "Medium"),
    ("Roads", "Chhindwara", "Sausar", "Poor quality material used in Sausar road",
     "The Sausar road work appears to have used poor quality material. The surface is cracking within three months of completion and the contractor has not responded to complaints.", "High"),
    ("Sanitation", "Chhindwara", "Amarwara", "Open defecation area near Amarwara school",
     "There is an open defecation area near the Amarwara school because the community toilet is not functional. This is a serious hygiene risk for children.", "High"),
    ("Healthcare", "Chhindwara", "Amarwara", "Only one nurse at Amarwara PHC at night",
     "There is only one nurse at the Amarwara PHC during the night shift and no doctor. Emergency cases have no option but to travel to the district hospital.", "High"),
]


def _slug(text: str) -> str:
    return "".join(c if c.isalnum() else "-" for c in text.lower()).strip("-")


def _build_complaint_payloads() -> list[dict]:
    payloads: list[dict] = []
    now = datetime.now(timezone.utc)

    for blueprint in ISSUE_BLUEPRINTS:
        count = blueprint["count"]
        for index in range(count):
            days_ago = random.randint(3, 240)
            complained_at = now - timedelta(days=days_ago, hours=random.randint(0, 20))

            # Status distribution weighted toward realistic field outcomes.
            if index == 0:
                status = random.choice(["Open", "Under Review", "In Progress", "In Progress", "Reopened", "Reopened"])
            elif index == 1:
                status = random.choice(["Resolved", "In Progress", "Reopened", "Resolved"])
            else:
                roll = random.random()
                if roll < 0.34:
                    status = "Resolved"
                elif roll < 0.55:
                    status = "In Progress"
                elif roll < 0.70:
                    status = "Under Review"
                elif roll < 0.84:
                    status = "Reopened"
                else:
                    status = "Open"

            reopen_count = 0
            if status == "Reopened":
                reopen_count = random.randint(1, 3)
            elif status == "Resolved" and random.random() < 0.12:
                reopen_count = 1  # resolved after an earlier reopen

            resolved_at = None
            if status == "Resolved":
                resolve_delta = timedelta(days=random.randint(1, 40), hours=random.randint(1, 22))
                candidate = complained_at + resolve_delta
                resolved_at = candidate if candidate < now else now - timedelta(hours=6)

            payloads.append(
                {
                    "title": blueprint["titles"][index % len(blueprint["titles"])],
                    "description": blueprint["body"][index % len(blueprint["body"])],
                    "category": blueprint["category"],
                    "district": blueprint["district"],
                    "locality": blueprint["locality"],
                    "department": DEPARTMENT_MAP[blueprint["category"]],
                    "priority": blueprint["priority"],
                    "status": status,
                    "complained_at": complained_at,
                    "resolved_at": resolved_at,
                    "reopen_count": reopen_count,
                }
            )

    for category, district, locality, title, body, priority in SINGLE_ISSUES:
        days_ago = random.randint(2, 200)
        complained_at = now - timedelta(days=days_ago, hours=random.randint(0, 20))
        status = random.choice(["Open", "Under Review", "In Progress", "Resolved", "Resolved", "Reopened"])
        resolved_at = None
        reopen_count = 0
        if status == "Resolved":
            candidate = complained_at + timedelta(days=random.randint(1, 30))
            resolved_at = candidate if candidate < now else now - timedelta(hours=5)
        if status == "Reopened":
            reopen_count = random.randint(1, 2)
        payloads.append(
            {
                "title": title,
                "description": body,
                "category": category,
                "district": district,
                "locality": locality,
                "department": DEPARTMENT_MAP[category],
                "priority": priority,
                "status": status,
                "complained_at": complained_at,
                "resolved_at": resolved_at,
                "reopen_count": reopen_count,
            }
        )

    return payloads


def seed(reset: bool = False) -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if reset:
            db.execute(delete(SimilarityReview))
            db.execute(delete(Recommendation))
            db.execute(delete(AIAnalysis))
            db.execute(delete(ComplaintHistory))
            db.execute(delete(Complaint))
            db.execute(delete(AuditLog))
            db.commit()

        if db.query(Complaint).count() > 0:
            print(f"[seed] complaints already present ({db.query(Complaint).count()}); skipping insert")
        else:
            admin = db.query(User).filter(User.email == settings.seed_admin_email).first()
            if not admin:
                admin = User(
                    email=settings.seed_admin_email,
                    full_name="District Grievance Administrator",
                    hashed_password=hash_password(settings.seed_admin_password),
                    role=UserRole.administrator.value,
                    department="District Grievance Cell",
                )
                db.add(admin)
            officer = db.query(User).filter(User.email == settings.seed_officer_email).first()
            if not officer:
                officer = User(
                    email=settings.seed_officer_email,
                    full_name="Ward Officer (Bhopal)",
                    hashed_password=hash_password(settings.seed_officer_password),
                    role=UserRole.officer.value,
                    department=DEPARTMENT_MAP["Sanitation"],
                )
                db.add(officer)
            db.commit()
            db.refresh(admin)
            db.refresh(officer)

            payloads = _build_complaint_payloads()
            for index, payload in enumerate(payloads, start=1):
                reference = f"GIQ-{1000 + index:05d}"
                complaint = Complaint(
                    reference=reference,
                    title=payload["title"][:238],
                    description=payload["description"],
                    language="en",
                    category=payload["category"],
                    department=payload["department"],
                    district=payload["district"],
                    locality=payload["locality"],
                    status=payload["status"],
                    priority=payload["priority"],
                    is_synthetic=True,
                    reopen_count=payload["reopen_count"],
                    complained_at=payload["complained_at"],
                    resolved_at=payload["resolved_at"],
                    created_by_id=admin.id if index % 3 == 0 else officer.id,
                )
                db.add(complaint)
                db.flush()

                db.add(
                    ComplaintHistory(
                        complaint_id=complaint.id,
                        action="created",
                        to_status="Open",
                        note="Synthetic demonstration record generated for GrievanceIQ.",
                        actor_id=admin.id,
                        actor_name=admin.full_name,
                        created_at=payload["complained_at"],
                    )
                )
                if payload["status"] != "Open":
                    db.add(
                        ComplaintHistory(
                            complaint_id=complaint.id,
                            action="status_change",
                            from_status="Open",
                            to_status=payload["status"],
                            note="Status advanced during field processing (synthetic).",
                            actor_id=officer.id,
                            actor_name=officer.full_name,
                            created_at=payload["complained_at"] + timedelta(days=2),
                        )
                    )
                if payload["reopen_count"] > 0:
                    db.add(
                        ComplaintHistory(
                            complaint_id=complaint.id,
                            action="reopened",
                            from_status="Resolved",
                            to_status="Reopened",
                            note="Citizen reported that the issue recurred after closure (synthetic).",
                            actor_id=officer.id,
                            actor_name=officer.full_name,
                            created_at=payload["complained_at"] + timedelta(days=18),
                        )
                    )

            db.commit()
            print(f"[seed] inserted {len(payloads)} synthetic complaints")

        # Fresh AI analyses for a sample of complaints so the UI has hydration data.
        from ai.classifier import get_classifier

        classifier = get_classifier()
        sample = db.query(Complaint).order_by(Complaint.complained_at.desc()).limit(30).all()
        for complaint in sample:
            if db.query(AIAnalysis).filter(AIAnalysis.complaint_id == complaint.id).first():
                continue
            result = classifier.analyse(title=complaint.title, text=complaint.description,
                                        reopen_count=complaint.reopen_count)
            db.add(
                AIAnalysis(
                    complaint_id=complaint.id,
                    predicted_category=result["predicted_category"],
                    category_confidence=result["category_confidence"],
                    suggested_department=result["suggested_department"],
                    suggested_priority=result["suggested_priority"],
                    priority_score=result["priority_score"],
                    summary=result["summary"],
                    keywords_json=json.dumps(result["keywords"]),
                    similar_json=json.dumps([]),
                    engine=result["engine"],
                )
            )
        db.commit()

        from routes.recommendations import generate_from_data

        created = generate_from_data(db)
        print(f"[seed] generated {len(created)} preventive recommendations")

        print(f"[seed] totals -> complaints={db.query(Complaint).count()}, "
              f"users={db.query(User).count()}, analyses={db.query(AIAnalysis).count()}, "
              f"recommendations={db.query(Recommendation).count()}")
        print(f"[seed] admin={settings.seed_admin_email} / {settings.seed_admin_password}")
        print(f"[seed] officer={settings.seed_officer_email} / {settings.seed_officer_password}")
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed GrievanceIQ with synthetic demo data")
    parser.add_argument("--reset", action="store_true", help="Delete existing complaint data first")
    args = parser.parse_args()
    seed(reset=args.reset)
