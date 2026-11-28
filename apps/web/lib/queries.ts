"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

export type Role = "viewer" | "operator" | "approver";
export type Me = { email: string; name: string; role: Role; workspace: string };

export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/api/me"), retry: false, staleTime: 60_000 });
}
