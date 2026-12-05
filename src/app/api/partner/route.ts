import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/auth";
import { getCollections, toObjectId } from "@/lib/db";
import { normalizeEmail, normalizePhone } from "@/lib/format";
import { getHouseholdMembersDTO } from "@/lib/household";
import { partnerInviteSchema } from "@/lib/validators";

const respondActionSchema = z.object({
  invitationId: z.string().trim().min(1),
  action: z.enum(["accept", "reject", "cancel"]),
});

export async function GET() {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const collections = await getCollections();
    const [members, outgoingDocs, incomingDocs] = await Promise.all([
      getHouseholdMembersDTO(collections, auth.household),
      collections.partnerInvitations
        .find({ householdId: auth.household._id, status: "pending" })
        .sort({ createdAt: -1 })
        .toArray(),
      collections.partnerInvitations
        .find({ inviteeId: auth.user._id, status: "pending" })
        .sort({ createdAt: -1 })
        .toArray(),
    ]);

    const relatedUserIds = Array.from(
      new Set([
        ...outgoingDocs.map((d) => d.ownerId.toHexString()),
        ...outgoingDocs.map((d) => d.inviteeId.toHexString()),
        ...incomingDocs.map((d) => d.ownerId.toHexString()),
        ...incomingDocs.map((d) => d.inviteeId.toHexString()),
      ])
    ).map((id) => new ObjectId(id));

    const relatedUsers = relatedUserIds.length
      ? await collections.users.find({ _id: { $in: relatedUserIds } }).toArray()
      : [];
    const userMap = new Map(relatedUsers.map((u) => [u._id.toHexString(), u]));

    const mapInvite = (inv: (typeof outgoingDocs)[number]) => {
      const owner = userMap.get(inv.ownerId.toHexString());
      const invitee = userMap.get(inv.inviteeId.toHexString());
      return {
        id: inv._id.toHexString(),
        householdId: inv.householdId.toHexString(),
        householdName: inv.householdName,
        ownerId: inv.ownerId.toHexString(),
        ownerName: owner?.name || "Account Owner",
        ownerEmail: owner?.email || "",
        inviteeId: inv.inviteeId.toHexString(),
        inviteeName: invitee?.name || "Partner",
        inviteeEmail: invitee?.email || "",
        inviteePhone: invitee?.phone || "",
        status: inv.status,
        createdAt: inv.createdAt.toISOString(),
      };
    };

    return NextResponse.json({
      household: {
        id: auth.household._id.toHexString(),
        name: auth.household.name,
        ownerId: auth.household.ownerId.toHexString(),
        isShared: members.length > 1,
      },
      role: auth.role,
      members,
      outgoingInvitations: outgoingDocs.map(mapInvite),
      incomingInvitations: incomingDocs.map(mapInvite),
    });
  } catch (err) {
    console.error("GET /api/partner error:", err);
    return NextResponse.json(
      { error: "Failed to load partner access details" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (auth.role !== "owner") {
      return NextResponse.json(
        { error: "Only the primary account owner can send partner invitations." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = partnerInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email or phone number" },
        { status: 400 }
      );
    }

    const identifier = parsed.data.identifier;
    const isEmail = identifier.includes("@");
    const query = isEmail
      ? { email: normalizeEmail(identifier) }
      : { phone: normalizePhone(identifier) };

    const collections = await getCollections();
    const invitee = await collections.users.findOne(query);
    if (!invitee) {
      return NextResponse.json(
        {
          error:
            "No registered MyHisab account found with that email or phone number. Ask your partner to create an account first.",
        },
        { status: 404 }
      );
    }

    if (invitee._id.equals(auth.user._id)) {
      return NextResponse.json(
        { error: "You cannot invite your own account." },
        { status: 400 }
      );
    }

    const alreadyMember = auth.household.members.some((m) =>
      m.userId.equals(invitee._id)
    );
    if (alreadyMember) {
      return NextResponse.json(
        { error: `${invitee.name} already has access to this shared account.` },
        { status: 409 }
      );
    }

    const existingPending = await collections.partnerInvitations.findOne({
      householdId: auth.household._id,
      inviteeId: invitee._id,
      status: "pending",
    });
    if (existingPending) {
      return NextResponse.json(
        { error: `An invitation is already pending for ${invitee.name}.` },
        { status: 409 }
      );
    }

    const now = new Date();
    const invitationDoc = {
      _id: new ObjectId(),
      householdId: auth.household._id,
      householdName: auth.household.name,
      ownerId: auth.user._id,
      inviteeId: invitee._id,
      status: "pending" as const,
      createdAt: now,
      updatedAt: now,
    };

    await collections.partnerInvitations.insertOne(invitationDoc);

    return NextResponse.json(
      {
        message: `Invitation sent to ${invitee.name}`,
        invitation: {
          id: invitationDoc._id.toHexString(),
          householdId: invitationDoc.householdId.toHexString(),
          householdName: invitationDoc.householdName,
          ownerId: auth.user._id.toHexString(),
          ownerName: auth.user.name,
          ownerEmail: auth.user.email,
          inviteeId: invitee._id.toHexString(),
          inviteeName: invitee.name,
          inviteeEmail: invitee.email,
          inviteePhone: invitee.phone,
          status: invitationDoc.status,
          createdAt: invitationDoc.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/partner error:", err);
    return NextResponse.json(
      { error: "Failed to send partner invitation" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = respondActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const invitationId = toObjectId(parsed.data.invitationId);
    if (!invitationId) {
      return NextResponse.json({ error: "Invalid invitation ID" }, { status: 400 });
    }

    const collections = await getCollections();
    const invitation = await collections.partnerInvitations.findOne({
      _id: invitationId,
      status: "pending",
    });
    if (!invitation) {
      return NextResponse.json(
        { error: "Invitation not found or already handled." },
        { status: 404 }
      );
    }

    const now = new Date();

    if (parsed.data.action === "cancel") {
      if (!invitation.ownerId.equals(auth.user._id)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      await collections.partnerInvitations.updateOne(
        { _id: invitation._id },
        { $set: { status: "cancelled", updatedAt: now } }
      );
      return NextResponse.json({ message: "Invitation cancelled" });
    }

    if (!invitation.inviteeId.equals(auth.user._id)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (parsed.data.action === "reject") {
      await collections.partnerInvitations.updateOne(
        { _id: invitation._id },
        { $set: { status: "rejected", updatedAt: now } }
      );
      return NextResponse.json({ message: "Invitation rejected" });
    }

    // Accept invitation
    const targetHousehold = await collections.households.findOne({
      _id: invitation.householdId,
    });
    if (!targetHousehold) {
      return NextResponse.json(
        { error: "Shared household no longer exists." },
        { status: 404 }
      );
    }

    // If user is currently a partner in a different household, leave that old membership first
    if (!auth.household._id.equals(targetHousehold._id) && auth.role === "partner") {
      await collections.households.updateOne(
        { _id: auth.household._id },
        {
          $pull: { members: { userId: auth.user._id } },
          $set: { updatedAt: now },
        }
      );
    }

    const alreadyInTarget = targetHousehold.members.some((m) =>
      m.userId.equals(auth.user._id)
    );
    if (!alreadyInTarget) {
      await collections.households.updateOne(
        { _id: targetHousehold._id },
        {
          $push: {
            members: {
              userId: auth.user._id,
              role: "partner",
              joinedAt: now,
            },
          },
          $set: { updatedAt: now },
        }
      );
    }

    await Promise.all([
      collections.users.updateOne(
        { _id: auth.user._id },
        { $set: { activeHouseholdId: targetHousehold._id, updatedAt: now } }
      ),
      collections.partnerInvitations.updateOne(
        { _id: invitation._id },
        { $set: { status: "accepted", updatedAt: now } }
      ),
    ]);

    return NextResponse.json({
      message: `You have joined ${targetHousehold.name}! Both accounts now share the same expenses and income.`,
    });
  } catch (err) {
    console.error("PATCH /api/partner error:", err);
    return NextResponse.json(
      { error: "Failed to respond to invitation" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const memberIdParam = req.nextUrl.searchParams.get("memberId");
    const collections = await getCollections();
    const now = new Date();

    if (auth.role === "owner" && memberIdParam) {
      const targetUserId = toObjectId(memberIdParam);
      if (!targetUserId) {
        return NextResponse.json({ error: "Invalid member ID" }, { status: 400 });
      }
      if (targetUserId.equals(auth.user._id)) {
        return NextResponse.json(
          { error: "Primary owner cannot be removed." },
          { status: 400 }
        );
      }

      const targetUser = await collections.users.findOne({ _id: targetUserId });
      await collections.households.updateOne(
        { _id: auth.household._id },
        {
          $pull: { members: { userId: targetUserId } },
          $set: { updatedAt: now },
        }
      );

      if (targetUser && targetUser.activeHouseholdId.equals(auth.household._id)) {
        await collections.users.updateOne(
          { _id: targetUser._id },
          {
            $set: {
              activeHouseholdId: targetUser.personalHouseholdId,
              updatedAt: now,
            },
          }
        );
      }

      return NextResponse.json({ message: "Partner access removed successfully" });
    }

    if (auth.role === "partner") {
      await collections.households.updateOne(
        { _id: auth.household._id },
        {
          $pull: { members: { userId: auth.user._id } },
          $set: { updatedAt: now },
        }
      );
      await collections.users.updateOne(
        { _id: auth.user._id },
        {
          $set: {
            activeHouseholdId: auth.user.personalHouseholdId,
            updatedAt: now,
          },
        }
      );
      return NextResponse.json({
        message: "You have left the shared account and returned to your personal account.",
      });
    }

    return NextResponse.json(
      { error: "Specify a partner member to remove." },
      { status: 400 }
    );
  } catch (err) {
    console.error("DELETE /api/partner error:", err);
    return NextResponse.json(
      { error: "Failed to update partner access" },
      { status: 500 }
    );
  }
}
