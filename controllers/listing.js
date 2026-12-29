const Listing = require("../models/listing.js");
const mbxGeocoding = require("@mapbox/mapbox-sdk/services/geocoding");
const mapToken = process.env.MAP_TOKEN;
const geocodingClient = mbxGeocoding({ accessToken: mapToken });

module.exports.index = async (req, res) => {
  const allListings = await Listing.find({});
  res.render("listings/index.ejs", { allListings });
};

module.exports.renderNewForm = (req, res) => {
  res.render("listings/new.ejs");
};

// finds coordinates using both location and country
async function findGeometry({ location, country }) {
  const response = await geocodingClient
    .forwardGeocode({ query: `${location}, ${country}`, limit: 1 })
    .send();
  return response.body.features[0]?.geometry;
}

module.exports.createListing = async (req, res) => {
  const geometry = await findGeometry(req.body.listing);
  if (!geometry) {
    req.flash("error", "Location not found. Please enter a more exact place.");
    return res.redirect("/listings/new");
  }

  const newListing = new Listing(req.body.listing);
  newListing.owner = req.user._id;
  newListing.image = { url: req.file.path, filename: req.file.filename };
  newListing.geometry = geometry;
  await newListing.save();

  req.flash("success", "New listing created!");
  res.redirect("/listings");
};

module.exports.showListing = async (req, res) => {
  let { id } = req.params;
  const listing = await Listing.findById(id)
    .populate({
      path: "reviews",
      populate: {
        path: "author",
      },
    })
    .populate("owner");
  if (!listing) {
    req.flash("error", "Listing you requested doesn't exist!");
    return res.redirect("/listings"); // must write the return keyword
  }
  console.log(listing);
  res.render("listings/show.ejs", { listing });
};

module.exports.renderEditFrom = async (req, res) => {
  let { id } = req.params;
  const listing = await Listing.findById(id);
  req.flash("success", " Listing Edited!");
  if (!listing) {
    req.flash("error", "Listing you requested doesn't exist!");
    return res.redirect("/listings");
  }

  let OriginalImageUrl = listing.image.url.replace(
    "/upload/",
    "/upload/h_20,w_20/",
  );
  res.render("listings/edit.ejs", { listing, OriginalImageUrl });
};

module.exports.updateListing = async (req, res) => {
  let { id } = req.params;
  const listing = await Listing.findById(id);
  listing.set(req.body.listing);

  const geometry = await findGeometry(req.body.listing);
  if (!geometry) {
    req.flash("error", "Location not found. Please enter a more exact place.");
    return res.redirect(`/listings/${id}/edit`);
  }
  listing.geometry = geometry;

  if (req.file) {
    listing.image = { url: req.file.path, filename: req.file.filename };
  }

  await listing.save();
  req.flash("success", "Listing Updated!");
  res.redirect(`/listings/${id}`);
};

module.exports.destroyListing = async (req, res) => {
  let { id } = req.params;
  let listDeleted = await Listing.findByIdAndDelete(id);
  console.log(listDeleted);
  req.flash("success", "Listing Deleted!");
  res.redirect("/listings");
};
