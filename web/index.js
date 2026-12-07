"use strict";

const PORTAL = { organiser: "/organiser.html", business: "/business.html", student: "/creator.html" };
const go = (user) => { location.href = PORTAL[user.role]; };

show("login", form([["email", "Email", "email"], ["password", "Password", "password"]], "Log in",
  async (d) => go(await Rawi.login(d.email, d.password))));

show("register-business", form([
  ["email", "Email", "email"], ["password", "Password (8+)", "password"], ["phone", "Phone"],
  ["name_en", "Business name (English)"], ["name_ar", "Business name (Arabic)"],
  ["category", "Category", "select", ["farm", "date_grower", "food", "crafts", "family_business", "tour_guide", "experience", "other"]],
], "Register business", async (d) => {
  go(await Rawi.register({ email: d.email, password: d.password, phone: d.phone, role: "business",
    business: { name_en: d.name_en, name_ar: d.name_ar, category: d.category } }));
}));

show("register-student", form([
  ["email", "Email", "email"], ["password", "Password (8+)", "password"], ["phone", "Phone"],
  ["full_name", "Full name"], ["date_of_birth", "Date of birth", "date"],
  ["education_level", "Education", "select", ["school", "university"]],
], "Register student", async (d) => {
  go(await Rawi.register({ email: d.email, password: d.password, phone: d.phone, role: "student",
    student: { full_name: d.full_name, date_of_birth: d.date_of_birth, education_level: d.education_level } }));
}));

// Already logged in? Go straight to the portal.
Rawi.refresh().then((ok) => { if (ok) go(Rawi.me()); });
