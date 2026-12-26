import * as cdk from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
const util = require("util")
import {
  EC2Client, GetManagedPrefixListEntriesCommand,
  DescribeManagedPrefixListsCommand
} from "@aws-sdk/client-ec2"; // ES Modules import
import { CLOUDFRONT_PREFIX_LIST, CLOUDFRONT_PREFIX_LIST_NAME, PrefixListFinder } from "../../../src";


describe("commons utils", async () => {

  test("PrefixListFinder synthesizes custom resource and returns prefix list id", () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, "TestStack");
    const finder = new PrefixListFinder(stack, "Finder", {
      prefixListName: CLOUDFRONT_PREFIX_LIST_NAME,
    });

    const prefixListId = finder.getPrefixListId();
    expect(prefixListId).toBeDefined();

    const template = Template.fromStack(stack);
    template.hasResourceProperties("Custom::AWS", {
      Create: Match.stringLikeRegexp("describeManagedPrefixLists"),
    });
    template.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: "ec2:DescribeManagedPrefixLists",
            Effect: "Allow",
            Resource: "*",
          }),
        ]),
      },
    });
  });

  test.skip("DescribeManagedPrefixListsCommand work as expected", async () => {

    const client = new EC2Client({});
    const input = {
      Filters: [
        { 
          Name: "prefix-list-name",
          Values: ["com.amazonaws.global.cloudfront.origin-facing"],
        },
      ]
    };
    const command = new DescribeManagedPrefixListsCommand(input);
    const response = await client.send(command);
    //console.log(util.inspect(response))
  })

  test.skip("GetManagedPrefixListEntriesCommand work as expected", async () => {

    const client = new EC2Client({});
    const input = {
      PrefixListId: CLOUDFRONT_PREFIX_LIST
    };
    const command = new GetManagedPrefixListEntriesCommand(input);
    const response = await client.send(command);
    console.log(util.inspect(response))
  })

})



