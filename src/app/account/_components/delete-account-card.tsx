"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import type { User } from "@/lib/firebase/auth";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { MAX_EMAIL } from "@/config/limits";
import { signOut } from "@/lib/firebase/auth";
import { deleteAccount } from "@/lib/firebase/callable";
import { getAuthErrorMessage } from "@/lib/firebase/errors";
import { cleanEmail } from "@/lib/sanitize";

/** Danger zone: delete the account after typing its email to confirm. */
export function DeleteAccountCard({ user }: { user: User }) {
  const router = useRouter();
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteAccount();
      await signOut().catch(() => undefined);
      toast.success("Your account has been deleted.");
      router.replace("/");
    } catch (err) {
      toast.error(getAuthErrorMessage(err));
      setDeleting(false);
    }
  }

  return (
    <Card className="border-destructive/40 ring-destructive/20">
      <CardHeader>
        <CardTitle className="text-destructive">Delete account</CardTitle>
        <CardDescription>
          Permanently delete your account and all saved transactions, wallets, recurring items, budgets, categories,
          and your profile photo. This cannot be undone.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive">
              <Trash2Icon />
              Delete my account
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently removes your account and all data. To
                confirm, type your email{" "}
                <span className="font-medium text-foreground">
                  {user.email}
                </span>{" "}
                below.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Input
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder={user.email ?? ""}
              autoComplete="off"
              maxLength={MAX_EMAIL}
            />
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setDeleteConfirm("")}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  handleDelete();
                }}
                disabled={
                  deleting ||
                  cleanEmail(deleteConfirm) !== cleanEmail(user.email ?? "")
                }
                className="bg-destructive text-white hover:bg-destructive/90"
              >
                {deleting && <Spinner data-icon="inline-start" />}
                {deleting ? "Deleting…" : "Delete account"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
