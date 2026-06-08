import { describe, expect, test } from "bun:test";
import { render } from "@testing-library/react";
import { useDevDescriptorSource } from "../descriptorSource";
import { createApiClient } from "../apiClient";

describe("descriptorSource", () => {
  test("useDevDescriptorSource returns null and error when env is missing", () => {
    // Temporarily clear environment
    const prevPort = import.meta.env.VITE_VULTURE_GATEWAY_PORT;
    const prevToken = import.meta.env.VITE_VULTURE_GATEWAY_TOKEN;
    
    // @ts-ignore
    import.meta.env.VITE_VULTURE_GATEWAY_PORT = undefined;
    // @ts-ignore
    import.meta.env.VITE_VULTURE_GATEWAY_TOKEN = undefined;

    let result: any = null;
    function Consumer() {
      result = useDevDescriptorSource();
      return null;
    }

    try {
      render(<Consumer />);
      expect(result).not.toBeNull();
      expect(result.data).toBeNull();
      expect(result.error).toContain("Missing");
    } finally {
      // Restore env
      // @ts-ignore
      import.meta.env.VITE_VULTURE_GATEWAY_PORT = prevPort;
      // @ts-ignore
      import.meta.env.VITE_VULTURE_GATEWAY_TOKEN = prevToken;
    }
  });

  test("useDevDescriptorSource returns data and null error when env is configured", () => {
    const prevPort = import.meta.env.VITE_VULTURE_GATEWAY_PORT;
    const prevToken = import.meta.env.VITE_VULTURE_GATEWAY_TOKEN;

    // @ts-ignore
    import.meta.env.VITE_VULTURE_GATEWAY_PORT = "9090";
    // @ts-ignore
    import.meta.env.VITE_VULTURE_GATEWAY_TOKEN = "my-test-secret-token";

    let result: any = null;
    function Consumer() {
      result = useDevDescriptorSource();
      return null;
    }

    try {
      render(<Consumer />);
      expect(result).not.toBeNull();
      expect(result.error).toBeNull();
      expect(result.data).not.toBeNull();
      expect(result.data.gateway.port).toBe(9090);
      expect(result.data.token).toBe("my-test-secret-token");

      // Verify it is compatible with createApiClient
      const client = createApiClient(result.data);
      expect(client.token).toBe("my-test-secret-token");
      expect(client.base).toBe("http://127.0.0.1:9090");
    } finally {
      // Restore
      // @ts-ignore
      import.meta.env.VITE_VULTURE_GATEWAY_PORT = prevPort;
      // @ts-ignore
      import.meta.env.VITE_VULTURE_GATEWAY_TOKEN = prevToken;
    }
  });
});
