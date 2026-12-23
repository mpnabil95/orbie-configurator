import { CONTROLLED_IDENTITIES } from '../domain/controlledData';
import type { SemanticDesignState } from '../domain/semanticState';

export function chainAssemblyFixture(): SemanticDesignState {
  return { ...CONTROLLED_IDENTITIES,
    "instances": [
      {
        "id": "instance-base",
        "productId": "base-03-heart-carabiner",
        "colorId": "hitam"
      },
      {
        "id": "instance-connector-top",
        "productId": "connector-01-jump-ring-10mm",
        "colorId": "silver"
      },
      {
        "id": "instance-chain",
        "productId": "chain-01-metal-extender-70mm",
        "colorId": "silver"
      },
      {
        "id": "instance-connector-bottom",
        "productId": "connector-01-jump-ring-6mm",
        "colorId": "silver"
      }
    ],
    "attachments": [
      {
        "parentInstance": "instance-base",
        "parentAnchor": "lower-eye",
        "childInstance": "instance-connector-top",
        "childAnchor": "inner",
        "rotationOffset": [
          0,
          0,
          0,
          1
        ]
      },
      {
        "parentInstance": "instance-connector-top",
        "parentAnchor": "outer",
        "childInstance": "instance-chain",
        "childAnchor": "top-end",
        "rotationOffset": [
          0,
          0,
          0,
          1
        ]
      },
      {
        "parentInstance": "instance-chain",
        "parentAnchor": "bottom-end",
        "childInstance": "instance-connector-bottom",
        "childAnchor": "inner",
        "rotationOffset": [
          0,
          0,
          0,
          1
        ]
      }
    ]
  };
}
