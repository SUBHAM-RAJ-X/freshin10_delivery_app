import React, { createContext, useState, useContext } from 'react';

const PackingContext = createContext(null); // Initialize with null to help debugging

export const PackingProvider = ({ children }) => {
  const [packedOrderIds, setPackedOrderIds] = useState(new Set());

  const markAsPacked = (orderId) => {
    setPackedOrderIds((prev) => {
      const next = new Set(prev);
      next.add(orderId);
      return next;
    });
  };

  const unmarkAsPacked = (orderId) => {
    setPackedOrderIds((prev) => {
      const next = new Set(prev);
      next.delete(orderId);
      return next;
    });
  };

  const isPacked = (orderId) => packedOrderIds.has(orderId);

  return (
    <PackingContext.Provider value={{ markAsPacked, unmarkAsPacked, isPacked }}>
      {children}
    </PackingContext.Provider>
  );
};

// This hook is what the screens call
export const usePacking = () => {
  const context = useContext(PackingContext);
  if (!context) {
    throw new Error('usePacking must be used within a PackingProvider');
  }
  return context;
};