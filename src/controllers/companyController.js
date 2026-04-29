const Company = require("../models/Company");

const companyController = {
  createCompany: async (req, res) => {
    try {
      const { name } = req.body;
      const created_by = req.user._id;

      if (req.user.role !== "admin") {
        return res
          .status(403)
          .json({ message: "Only administrators can create companies." });
      }

      const existingCompany = await Company.findOne({ name });
      if (existingCompany) {
        return res
          .status(400)
          .json({ message: "Company with this name already exists." });
      }

      const newCompany = await Company.create({
        name,
        created_by,
      });

      res
        .status(201)
        .json({ message: "Company created successfully", company: newCompany });
    } catch (error) {
      console.error("Error creating company:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  },

  getCompanies: async (req, res) => {
    try {
      let companies;
      if (req.user.role === "admin") {
        companies = await Company.find();
      } else if (req.user.company_id) {
        companies = await Company.find({ _id: req.user.company_id });
      } else {
        return res.status(403).json({
          message: "Access denied. User not associated with a company.",
        });
      }

      res.status(200).json({ companies });
    } catch (error) {
      console.error("Error fetching companies:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  },

  getCompanyById: async (req, res) => {
    try {
      const { id } = req.params;
      const company = await Company.findById(id);

      if (!company) {
        return res.status(404).json({ message: "Company not found." });
      }

      if (
        req.user.role !== "admin" &&
        req.user.company_id.toString() !== company._id.toString()
      ) {
        return res.status(403).json({ message: "Access denied." });
      }

      res.status(200).json({ company });
    } catch (error) {
      console.error("Error fetching company by ID:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  },

  updateCompany: async (req, res) => {
    try {
      const { id } = req.params;
      const { name } = req.body;

      const company = await Company.findById(id);
      if (!company) {
        return res.status(404).json({ message: "Company not found." });
      }

      if (req.user.role !== "admin") {
        return res
          .status(403)
          .json({ message: "Only administrators can update companies." });
      }

      company.name = name || company.name;
      await company.save();

      res
        .status(200)
        .json({ message: "Company updated successfully", company });
    } catch (error) {
      console.error("Error updating company:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  },

  deleteCompany: async (req, res) => {
    try {
      const { id } = req.params;

      const company = await Company.findById(id);
      if (!company) {
        return res.status(404).json({ message: "Company not found." });
      }

      if (req.user.role !== "admin") {
        return res
          .status(403)
          .json({ message: "Only administrators can delete companies." });
      }

      await Company.findByIdAndDelete(id);
      res.status(200).json({ message: "Company deleted successfully" });
    } catch (error) {
      console.error("Error deleting company:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  },
};

module.exports = companyController;
