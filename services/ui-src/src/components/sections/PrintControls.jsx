import React, { useState } from "react";
import PropTypes from "prop-types";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPrint } from "@fortawesome/free-solid-svg-icons";
import { Alert, Button, Spinner } from "@cmsgov/design-system";

const PRINT_STATUS = {
  IDLE: "idle",
  PRINTING: "printing",
  ERROR: "error",
};

export const PrintControls = ({ children, onPrint }) => {
  const [status, setStatus] = useState(PRINT_STATUS.IDLE);
  const isPrinting = status === PRINT_STATUS.PRINTING;

  const handlePrint = async () => {
    setStatus(PRINT_STATUS.PRINTING);
    try {
      await onPrint();
      setStatus(PRINT_STATUS.IDLE);
    } catch {
      setStatus(PRINT_STATUS.ERROR);
    }
  };

  const printButton = (
    <Button
      className="ds-c-button--solid ds-c-button--large print-all-btn no-print"
      onClick={handlePrint}
      disabled={isPrinting}
      aria-busy={isPrinting}
      title="Print"
    >
      {isPrinting ? (
        <Spinner role="presentation" aria-valuetext="" />
      ) : (
        <FontAwesomeIcon icon={faPrint} />
      )}{" "}
      {isPrinting ? "Generating PDF..." : "Print"}
    </Button>
  );

  return (
    <>
      {status === PRINT_STATUS.ERROR && (
        <Alert
          autoFocus
          variation="error"
          className="print-error no-print"
          heading="We couldn’t generate the PDF."
        >
          Please try again. If the problem continues, email the MDCT Help Desk
          at <a href="mailto:mdct_help@cms.hhs.gov">mdct_help@cms.hhs.gov</a>.
        </Alert>
      )}
      <div className="print-all">
        <div className="print-directions">
          <p>Click below to print full CARTS report shown here</p>
          {printButton}
        </div>
        {children}
        {printButton}
      </div>
    </>
  );
};

PrintControls.propTypes = {
  children: PropTypes.node.isRequired,
  onPrint: PropTypes.func.isRequired,
};
