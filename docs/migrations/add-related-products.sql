-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "relatedProductIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

