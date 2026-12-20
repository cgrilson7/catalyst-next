// Everything about the bill and the calendar that will change. Update this file after
// the bill is reintroduced in the 120th Congress; the letters and the page read from it.

export const config = {
  billName: "Ban Artificial Superintelligence Act",

  // The bill as introduced in the 119th Congress. These numbers expire when that
  // Congress ends on January 3, 2027.
  introduced: {
    year: 2026,
    house: "H.R. 10538",
    senate: "S. 5493",
    houseUrl: "https://www.congress.gov/bill/119th-congress/house-bill/10538/cosponsors",
    senateUrl: "https://www.congress.gov/bill/119th-congress/senate-bill/5493/cosponsors",
    textUrl: "https://www.govinfo.gov/content/pkg/BILLS-119hr10538ih/html/BILLS-119hr10538ih.htm",
  },

  // Set to the new numbers once the bill is reintroduced, for example
  // { house: "H.R. 123", senate: "S. 45" }. Either one can be left out.
  reintroduced: null as null | { house?: string; senate?: string },

  // When the 120th Congress is sworn in. Before this moment, new members are
  // addressed as "Representative-elect" and "Senator-elect".
  newCongressStarts: "2027-01-03T12:00:00-05:00",
  newCongressDate: "January 3, 2027",

  // Shown on the page so visitors know how fresh the data is.
  houseListPublished: "December 17, 2026",
  contactsChecked: "December 20, 2026",
  pageUpdated: "December 20, 2026",

  findYourRep: "https://www.house.gov/representatives/find-your-representative",
  houseDirectory: "https://www.house.gov/representatives",
  senateDirectory: "https://www.senate.gov/senators/senators-contact.htm",
  switchboard: "(202) 224-3121",
};
