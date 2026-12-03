"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import type { AmazonAffiliateProduct as AmazonAffiliateProductData } from "@/lib/amazon-affiliates";
import { getAmazonProductAnchorId } from "@/lib/amazon-product-links.mjs";
import { getStickyScrollOffset } from "@/lib/scroll-to-anchor";

interface AmazonAffiliateProductProps {
  product: AmazonAffiliateProductData;
  /** When false, omit the Associates line (use once for a product group). */
  showDisclosure?: boolean;
}

export function AmazonAffiliateProduct({
  product,
  showDisclosure = true,
}: AmazonAffiliateProductProps) {
  return (
    <aside
      id={getAmazonProductAnchorId(product)}
      className="@container scroll-mt-36 rounded-2xl border border-[#e5c9a3] bg-[#fffaf1] p-5 shadow-[0_3px_14px_rgba(99,63,25,0.07)] target:ring-2 target:ring-[#dba86a]/50 sm:p-6"
      aria-label={`Shop ${product.title} on Amazon`}
    >
      <div className="flex flex-col gap-5 @[28rem]:flex-row @[28rem]:items-center @[28rem]:gap-6">
        <div className="mx-auto flex h-36 w-36 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#f0e1cc] bg-white @[28rem]:mx-0 @[28rem]:h-44 @[28rem]:w-44">
          <Image
            src={product.imageSrc}
            alt={product.imageAlt}
            width={176}
            height={176}
            sizes="(max-width: 639px) 144px, 176px"
            className="h-full w-full object-contain"
          />
        </div>

        <div className="min-w-0 flex-1 text-center @[28rem]:text-left">
          <p className="text-xs font-semibold tracking-wide text-accent uppercase">
            Kitchen pick
          </p>
          <p className="mt-1 font-serif text-xl leading-snug text-foreground @[28rem]:text-[22px]">
            {product.title}
          </p>
          {product.blurb ? (
            <p className="mt-2 text-[15px] leading-relaxed text-muted">
              {product.blurb}
            </p>
          ) : null}
          <a
            href={product.affiliateUrl}
            data-amazon-product-link
            data-product-id={getAmazonProductAnchorId(product)}
            data-product-title={product.title}
            target="_blank"
            rel="nofollow sponsored noopener noreferrer"
            aria-label="View on Amazon"
            className="mt-4 inline-flex h-[52px] max-w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#FCD200] bg-[#FFD814] px-6 shadow-sm transition hover:bg-[#F7CA00] hover:shadow-md"
          >
            <span className="text-[19px] font-semibold leading-none tracking-tight !text-[#0F1111]">
              View on
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element -- local brand mark; avoid stale image optimizer cache */}
            <img
              src="/brand/amazon-logo.png?v=5"
              alt=""
              width={196}
              height={62}
              className="h-6 w-auto shrink-0 translate-y-[1px]"
            />
          </a>
          {showDisclosure ? <AmazonAffiliateDisclosure /> : null}
        </div>
      </div>
    </aside>
  );
}

export function AmazonAffiliateDisclosure() {
  return (
    <p className="mt-3 text-xs leading-relaxed text-[#8a7a6c]">
      As an Amazon Associate I earn from qualifying purchases. If you buy
      through these links, we may earn a small commission at no extra cost to
      you.{" "}
      <Link
        href="/affiliate-disclosure/"
        className="font-semibold text-accent transition hover:text-accent-dark"
      >
        Affiliate disclosure
      </Link>
    </p>
  );
}

interface AmazonAffiliateProductListProps {
  products: AmazonAffiliateProductData[];
  className?: string;
}

/** Renders one or more affiliate picks with a single shared disclosure. */
export function AmazonAffiliateProductList({
  products,
  className = "mt-4 space-y-3",
}: AmazonAffiliateProductListProps) {
  const anchorIds = products.map(getAmazonProductAnchorId).join(" ");

  useEffect(() => {
    // Reapply product fragments after hydration, when the full article layout is
    // available. Native pre-hydration scrolling can miss later cards on hubs.
    const landOnProduct = () => {
      const id = window.location.hash.slice(1);
      if (!id || !anchorIds.split(" ").includes(id)) return;
      const element = document.getElementById(id);
      if (!element) return;
      const top = element.getBoundingClientRect().top + window.scrollY - getStickyScrollOffset();
      window.scrollTo({ top, behavior: "instant" });
    };
    const frame = window.requestAnimationFrame(landOnProduct);
    window.addEventListener("hashchange", landOnProduct);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", landOnProduct);
    };
  }, [anchorIds]);

  if (products.length === 0) return null;

  return (
    <div className={className}>
      {products.map((product) => (
        <AmazonAffiliateProduct
          key={product.affiliateUrl}
          product={product}
          showDisclosure={false}
        />
      ))}
      <AmazonAffiliateDisclosure />
    </div>
  );
}
