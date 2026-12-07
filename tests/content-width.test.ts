import { describe, expect, it } from "vitest";
import {
  CONTENT_MAX_WIDTH,
  contentMaxWidth,
  isWideWindow,
  pageMaxWidth,
  PHONE_COLUMN_WIDTH,
  SELLER_MAX_WIDTH,
  sideGutter,
} from "../lib/content-width";

const phone = { width: 390, height: 844 };
const phoneLandscape = { width: 844, height: 390 };
const tablet = { width: 820, height: 1180 };
const desktop = { width: 1280, height: 800 };

describe("content width on tablets and computers (QA R2-79)", () => {
  it("treats only tablets and computers as wide, never a phone on its side", () => {
    expect(isWideWindow(phone)).toBe(false);
    expect(isWideWindow(phoneLandscape)).toBe(false);
    expect(isWideWindow(tablet)).toBe(true);
    expect(isWideWindow(desktop)).toBe(true);
  });

  it("gives every customer screen the same column on wide windows", () => {
    expect(contentMaxWidth(tablet)).toBe(CONTENT_MAX_WIDTH);
    expect(contentMaxWidth(desktop, PHONE_COLUMN_WIDTH)).toBe(CONTENT_MAX_WIDTH);
    expect(pageMaxWidth(desktop, "/login")).toBe(CONTENT_MAX_WIDTH);
    expect(pageMaxWidth(desktop, "/product/2")).toBe(CONTENT_MAX_WIDTH);
  });

  it("leaves phones as they were", () => {
    expect(contentMaxWidth(phone)).toBeUndefined();
    expect(contentMaxWidth(phoneLandscape, PHONE_COLUMN_WIDTH)).toBe(PHONE_COLUMN_WIDTH);
    expect(pageMaxWidth(phone, "/checkout")).toBeUndefined();
    expect(pageMaxWidth(phoneLandscape, "/seller/catalog")).toBeUndefined();
  });

  it("keeps the merchant width for store screens and the whole window for the admin", () => {
    expect(pageMaxWidth(tablet, "/seller/catalog")).toBe(SELLER_MAX_WIDTH);
    expect(pageMaxWidth(desktop, "/admin")).toBeUndefined();
    expect(pageMaxWidth(desktop, "/admin/orders")).toBeUndefined();
    expect(pageMaxWidth(desktop, "/administrador")).toBe(CONTENT_MAX_WIDTH);
  });

  it("centers a column with equal gutters", () => {
    expect(sideGutter(1280, 600)).toBe(340);
    expect(sideGutter(390, 600)).toBe(0);
    expect(sideGutter(1280, undefined)).toBe(0);
  });
});
