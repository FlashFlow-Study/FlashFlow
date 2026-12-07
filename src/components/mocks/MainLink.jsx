import React from "react";
import { Link } from "react-router-dom";

const MAIN_ORIGIN = "https://flashflowstudy.com";

const onMocksHost = () =>
  typeof window !== "undefined" && window.location.hostname.startsWith("mocks.");

/**
 * Internal link that stays on the main domain when the hub is served from the
 * mocks subdomain, and navigates in-app everywhere else.
 */
export default function MainLink({ to, className, children, ...rest }) {
  if (onMocksHost()) {
    return (
      <a href={`${MAIN_ORIGIN}${to}`} className={className} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to} className={className} {...rest}>
      {children}
    </Link>
  );
}