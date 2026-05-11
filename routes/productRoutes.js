const express = require("express");
const axios = require("axios");

const router = express.Router();

const BASE_URL = "https://dummyjson.com";
const LOGIN_URL = `${BASE_URL}/auth/login`;
const PRODUCTS_URL = `${BASE_URL}/products`;

// Temporary app memory
let addedProducts = [];
let deletedProductIds = [];
let updatedProducts = {};

function isAuthenticated(req, res, next) {
  if (req.session.user) {
    return next();
  }

  res.redirect("/");
}

// Login page
router.get("/", (req, res) => {
  res.render("login", { error: null });
});

// Login action
router.post("/login", async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.render("login", {
      error: "Username and password are required.",
    });
  }

  try {
    const response = await axios.post(LOGIN_URL, {
      username,
      password,
      expiresInMins: 30,
    });

    console.log("Login Status Code:", response.status);

    req.session.user = {
      id: response.data.id,
      username: response.data.username,
      firstName: response.data.firstName,
      lastName: response.data.lastName,
      token: response.data.accessToken,
    };

    res.redirect("/dashboard");
  } catch (error) {
    res.render("login", {
      error: "Invalid username or password.",
    });
  }
});

// Dashboard page
router.get("/dashboard", isAuthenticated, (req, res) => {
  res.render("dashboard", {
    user: req.session.user,
  });
});

// Products page
router.get("/products", isAuthenticated, async (req, res) => {
  try {
    const response = await axios.get(PRODUCTS_URL);

    console.log("Read Products Status Code:", response.status);

    const apiProducts = response.data.products
      .filter((product) => !deletedProductIds.includes(String(product.id)))
      .map((product) => updatedProducts[String(product.id)] || product);

    const message = req.session.message || null;
    req.session.message = null;

    res.render("products", {
      user: req.session.user,
      products: [...addedProducts, ...apiProducts],
      message,
    });
  } catch (error) {
    const message = req.session.message || "Unable to load products.";
    req.session.message = null;

    res.render("products", {
      user: req.session.user,
      products: addedProducts,
      message,
    });
  }
});

// Add product page
router.get("/add-product", isAuthenticated, (req, res) => {
  res.render("add-product", {
    user: req.session.user,
    error: null,
    message: null,
  });
});

// Add product action
router.post("/add-product", isAuthenticated, async (req, res) => {
  const { title, description, price, brand, category } = req.body;

  if (!title || !description || !price || !brand || !category) {
    return res.render("add-product", {
      user: req.session.user,
      error: "All fields are required.",
      message: null,
    });
  }

  if (isNaN(price) || Number(price) <= 0) {
    return res.render("add-product", {
      user: req.session.user,
      error: "Price must be a positive number.",
      message: null,
    });
  }

  try {
    const response = await axios.post(`${PRODUCTS_URL}/add`, {
      title,
      description,
      price: Number(price),
      brand,
      category,
    });

    console.log("Create Product Status Code:", response.status);

    const newProduct = {
      id: Date.now(),
      title,
      description,
      price: Number(price),
      brand,
      category,
      isLocal: true,
    };

    addedProducts.unshift(newProduct);

    req.session.message = `Product created successfully. Status Code: ${response.status}`;

    res.redirect("/products");
  } catch (error) {
    res.render("add-product", {
      user: req.session.user,
      error: "Unable to create product.",
      message: null,
    });
  }
});

// Edit product page
router.get("/edit-product/:id", isAuthenticated, async (req, res) => {
  const productId = req.params.id;

  const addedProduct = addedProducts.find(
    (product) => String(product.id) === String(productId)
  );

  if (addedProduct) {
    return res.render("edit-product", {
      user: req.session.user,
      product: addedProduct,
      error: null,
      message: null,
    });
  }

  if (updatedProducts[String(productId)]) {
    return res.render("edit-product", {
      user: req.session.user,
      product: updatedProducts[String(productId)],
      error: null,
      message: null,
    });
  }

  try {
    const response = await axios.get(`${PRODUCTS_URL}/${productId}`);

    console.log("Get Product Status Code:", response.status);

    res.render("edit-product", {
      user: req.session.user,
      product: response.data,
      error: null,
      message: null,
    });
  } catch (error) {
    res.redirect("/products");
  }
});

// Edit product action
router.post("/edit-product/:id", isAuthenticated, async (req, res) => {
  const productId = req.params.id;
  const { title, description, price, brand, category } = req.body;

  const editedProduct = {
    id: productId,
    title,
    description,
    price: Number(price),
    brand,
    category,
  };

  if (!title || !description || !price || !brand || !category) {
    return res.render("edit-product", {
      user: req.session.user,
      product: editedProduct,
      error: "All fields are required.",
      message: null,
    });
  }

  if (isNaN(price) || Number(price) <= 0) {
    return res.render("edit-product", {
      user: req.session.user,
      product: editedProduct,
      error: "Price must be a positive number.",
      message: null,
    });
  }

  try {
    const isAddedProduct = addedProducts.some(
      (product) => String(product.id) === String(productId)
    );

    const apiProductId = isAddedProduct ? 1 : productId;

    const response = await axios.put(`${PRODUCTS_URL}/${apiProductId}`, {
      title,
      description,
      price: Number(price),
      brand,
      category,
    });

    console.log("Update Product Status Code:", response.status);

    if (isAddedProduct) {
      addedProducts = addedProducts.map((product) => {
        if (String(product.id) === String(productId)) {
          return {
            ...editedProduct,
            id: productId,
            isLocal: true,
          };
        }

        return product;
      });
    } else {
      updatedProducts[String(productId)] = {
        ...editedProduct,
        id: Number(productId),
      };
    }

    req.session.message = `Product updated successfully. Status Code: ${response.status}`;

    res.redirect("/products");
  } catch (error) {
    res.render("edit-product", {
      user: req.session.user,
      product: editedProduct,
      error: "Unable to update product.",
      message: null,
    });
  }
});

// Delete product action
router.post("/delete-product/:id", isAuthenticated, async (req, res) => {
  const productId = req.params.id;

  try {
    const isAddedProduct = addedProducts.some(
      (product) => String(product.id) === String(productId)
    );

    const apiProductId = isAddedProduct ? 1 : productId;

    const response = await axios.delete(`${PRODUCTS_URL}/${apiProductId}`);

    console.log("Delete Product Status Code:", response.status);

    if (isAddedProduct) {
      addedProducts = addedProducts.filter(
        (product) => String(product.id) !== String(productId)
      );
    } else {
      if (!deletedProductIds.includes(String(productId))) {
        deletedProductIds.push(String(productId));
      }

      delete updatedProducts[String(productId)];
    }

    req.session.message = `Product deleted successfully. Status Code: ${response.status}`;

    res.redirect("/products");
  } catch (error) {
    res.redirect("/products");
  }
});

// Logout
router.get("/logout", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/");
  });
});

module.exports = router;