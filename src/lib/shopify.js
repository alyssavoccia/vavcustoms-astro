import { createStorefrontApiClient } from "@shopify/storefront-api-client";

const domain = import.meta.env.PUBLIC_SHOPIFY_STORE_DOMAIN;
const token = import.meta.env.PUBLIC_SHOPIFY_STOREFRONT_TOKEN;

export const shopifyClient = createStorefrontApiClient({
  storeDomain: `https://${domain}`,
  apiVersion: "2026-01",
  publicAccessToken: token,
});

const PRODUCT_CARD_FIELDS = `
  id
  title
  handle
  category {
    id
    name
  }
  priceRange {
    minVariantPrice {
      amount
      currencyCode
    }
  }
  images(first: 1) {
    edges {
      node {
        url
        altText
      }
    }
  }
  variants(first: 1) {
    edges {
      node {
        id
        title
        price {
          amount
          currencyCode
        }
        availableForSale
      }
    }
  }
`;

export async function getProducts(first = 20) {
  const query = `
    query getProducts($first: Int!) {
      products(first: $first) {
        edges {
          node {
            ${PRODUCT_CARD_FIELDS}
          }
        }
      }
    }
  `;

  try {
    const response = await shopifyClient.request(query, { variables: { first } });
    return response?.data?.products?.edges?.map((edge) => edge.node) || [];
  } catch (error) {
    console.error("Error fetching products:", error);
    return [];
  }
}

export async function getAllProductHandles() {
  const query = `
    query getAllHandles {
      products(first: 250) {
        edges {
          node {
            handle
          }
        }
      }
    }
  `;

  try {
    const response = await shopifyClient.request(query);
    return response?.data?.products?.edges?.map((edge) => edge.node.handle) || [];
  } catch (error) {
    console.error("Error fetching product handles:", error);
    return [];
  }
}

export async function getProductByHandle(handle) {
  const query = `
    query getProductByHandle($handle: String!) {
      productByHandle(handle: $handle) {
        id
        title
        descriptionHtml
        handle
        features: metafield(namespace: "custom", key: "features") {
          id
          type
          references(first: 10) {
            nodes {
              ... on Metaobject {
                id
                handle
                type
                fields {
                  key
                  value
                  type
                }
              }
            }
          }
        }
        care_instructions: metafield(namespace: "custom", key: "care_instructions") {
          id
          type
          references(first: 10) {
            nodes {
              ... on Metaobject {
                id
                handle
                type
                fields {
                  key
                  value
                  type
                }
              }
            }
          }
        }
        priceRange {
          minVariantPrice {
            amount
            currencyCode
          }
        }
        images(first: 5) {
          edges {
            node {
              url
              altText
            }
          }
        }
        variants(first: 10) {
          edges {
            node {
              id
              title
              price {
                amount
                currencyCode
              }
              availableForSale
            }
          }
        }
      }
    }
  `;

  try {
    const response = await shopifyClient.request(query, { variables: { handle: handle.trim() } });
    if (response.errors) {
      console.error("GraphQL errors:", response.errors);
      return null;
    }
    return response?.data?.productByHandle || null;
  } catch (error) {
    console.error("Error fetching product:", error);
    return null;
  }
}

export async function createShopifyCheckout(lineItems) {
  const cartCreateQuery = `
    mutation cartCreate($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          id
          checkoutUrl
          totalQuantity
          cost {
            totalAmount {
              amount
              currencyCode
            }
          }
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const response = await shopifyClient.request(cartCreateQuery, {
    variables: { input: { lines: lineItems } },
  });

  if (response.errors?.graphQLErrors) {
    throw new Error(`GraphQL Error: ${response.errors.graphQLErrors[0]?.message || "Unknown GraphQL error"}`);
  }

  const data = response.data || response;

  if (!data.cartCreate) throw new Error("cartCreate not found in response");
  if (data.cartCreate.userErrors?.length > 0) {
    throw new Error(`Cart Error: ${data.cartCreate.userErrors[0].message}`);
  }
  if (!data.cartCreate.cart?.checkoutUrl) throw new Error("No checkout URL returned");

  return data.cartCreate.cart.checkoutUrl;
}

export async function getFirstVariant(productId) {
  const variantQuery = `
    query getProductVariants($id: ID!) {
      product(id: $id) {
        variants(first: 1) {
          edges {
            node {
              id
              title
              price {
                amount
                currencyCode
              }
              availableForSale
            }
          }
        }
      }
    }
  `;

  const response = await shopifyClient.request(variantQuery, { variables: { id: productId } });
  const data = response.data || response;
  return data?.product?.variants?.edges?.[0]?.node || null;
}
