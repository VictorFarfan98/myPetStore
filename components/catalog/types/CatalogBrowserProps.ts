import type { CatalogBrowserAction } from "./CatalogBrowserAction";
import type { CatalogBrowserRow } from "./CatalogBrowserRow";

export type CatalogBrowserProps = {
  rows: CatalogBrowserRow[];
  title: string;
  singular: string;
  create: CatalogBrowserAction;
  update: CatalogBrowserAction;
  remove: CatalogBrowserAction;
  speciesCatalog?: boolean;
};
